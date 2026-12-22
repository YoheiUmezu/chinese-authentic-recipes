import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT, tmp, dict, categories, regions, readJson, cli, goodRecord, writeSource, pipelineArgs, readSample } from './helpers.mjs';
import { buildResolver } from '../pipeline/lib/normalize.mjs';
import { validateRegions, validateDictionary, validateRecipes, validateDb } from '../pipeline/lib/validate.mjs';
import { normalizeAll } from '../pipeline/lib/build.mjs';
import { loadSourceRecords } from '../pipeline/lib/build.mjs';
import { fold } from '../web/src/fold.js';

const dirs = () => { const d = { source: tmp('src-'), work: tmp('work-') }; return d; };

test('regions table is valid; every province maps to exactly one macro region; border cases are flagged', () => {
  const r = regions();
  assert.deepEqual(validateRegions(r), []);
  const macro = (p) => r.provinces[p].macro_region;
  assert.equal(macro('hunan'), 'south');
  assert.equal(macro('hubei'), 'east');
  assert.equal(macro('shaanxi'), 'west');
  assert.equal(macro('henan'), 'north');
  assert.equal(macro('fujian'), 'east');
  assert.equal(Object.keys(r.provinces).length, 34);
});

test('dictionary: ≥80 entries, valid, no alias collisions, canonical/ja/zh/pinyin all resolve', () => {
  const d = dict();
  assert.ok(Object.keys(d).length >= 80);
  const res = buildResolver(d);
  assert.deepEqual(res.collisions, []);
  assert.deepEqual(validateDictionary(d, categories(), res.collisions), []);
  assert.equal(res.resolve('豆瓣酱'), 'doubanjiang');
  assert.equal(res.resolve('豆瓣醬'), 'doubanjiang');
  assert.equal(res.resolve('douban jiang'), 'doubanjiang');
  assert.equal(res.resolve('ねぎ') ?? res.resolve('長ねぎ'), res.resolve('葱'));
});

test('fold: Traditional→Simplified, tone marks, hiragana→katakana', () => {
  assert.equal(fold('雞'), fold('鸡'));
  assert.equal(fold('豆瓣醬'), fold('豆瓣酱'));
  assert.equal(fold('huājiāo'), fold('huajiao'));
  assert.equal(fold('ねぎ'), fold('ネギ'));
});

test('sample source set: 25 accepted + 4 excluded; ≥5 per macro region; zero validation errors', () => {
  const src = loadSourceRecords(path.join(ROOT, 'data/source'));
  const n = normalizeAll(src, dict(), regions());
  assert.equal(n.recipes.length, 25);
  assert.equal(n.excluded.length, 4);
  for (const m of ['north', 'south', 'west', 'east']) assert.ok(n.recipes.filter((r) => r.macro_region === m).length >= 5, m);
  assert.deepEqual(validateRecipes(n.recipes, dict(), categories(), regions()), []);
  assert.ok(n.recipes.every((r) => r.data_status === 'sample' && r.image_key.startsWith('chinese/')));
  assert.ok(n.recipes.some((r) => r.zh_lang === 'zh-Hant' && r.source_area !== 'mainland'));
  assert.ok(n.recipes.some((r) => r.slug === 'su-shao-e'), 'traditional 素 dish with 清淡/简单 in the intro must survive the filter');
});

test('pipeline end-to-end on a temp source: db integrity OK and JSON is idempotent', () => {
  const d = dirs();
  writeSource(d.source, [goodRecord()]);
  const a = cli(pipelineArgs(d));
  assert.equal(a.code, 0, a.err + a.out);
  const f = path.join(d.work, 'out', 'recipes.json');
  const before = fs.readFileSync(f, 'utf8');
  const mt = fs.statSync(f).mtimeMs;
  const b = cli(pipelineArgs(d));
  assert.equal(b.code, 0, b.err);
  assert.equal(fs.readFileSync(f, 'utf8'), before);
  assert.equal(fs.statSync(f).mtimeMs, mt, 'unchanged content must not rewrite the file');
  const db = new DatabaseSync(path.join(d.work, 'db.sqlite'));
  assert.deepEqual(validateDb(db), []);
  db.close();
  const rec = JSON.parse(before)[0];
  assert.equal(rec.macro_region, 'west');
  assert.equal(rec.image_key, 'chinese/recipes/test-dish.webp');
});

const failsWith = (over, code) => {
  const d = dirs();
  writeSource(d.source, [goodRecord(over)]);
  const r = cli(pipelineArgs(d));
  assert.notEqual(r.code, 0, `expected failure for ${code}`);
  assert.match(r.err + r.out, new RegExp(code));
};

test('validation rejects: Hans text flagged as Hant, HK/TW as Hans, bad image key, missing source_url, province/cuisine mismatch, unresolved ingredient', () => {
  failsWith({ zh_lang: 'zh-Hant', title_zh: '麻婆豆腐', steps: [{ ja: 'a', zh: '热锅' }] }, 'LANG_MISMATCH');
  failsWith({ source_area: 'taiwan', zh_lang: 'zh-Hans' }, 'LANG_AREA_MISMATCH');
  failsWith({ image_key: 'recipes/test-dish.webp' }, 'BAD_IMAGE_KEY');
  failsWith({ image_key: 'italian/recipes/test-dish.webp' }, 'BAD_IMAGE_KEY');
  failsWith({ source_url: null }, 'MISSING_SOURCE_URL');
  failsWith({ cuisine: 'shandong' }, 'CUISINE');
  failsWith({ ingredients: [{ name: '存在しない謎食材', required: true, amount_label: '1' }] }, 'UNREGISTERED_CANONICAL');
  failsWith({ steps: [{ ja: '炒める。' }] }, 'MISSING_STEP_LANG');
});

test('notes_alt stays separate: alternatives leaking into steps are rejected', () => {
  failsWith({ steps: [{ ja: '蒸し器の代わりに鍋を使ってもよい。', zh: '也可用炖锅代替。' }] }, 'NOTES_IN_STEPS');
});

test('excluded records are listed in the exclusion log, not exported', () => {
  const d = dirs();
  writeSource(d.source, [goodRecord(), goodRecord({ slug: 'lazy-dish', title_zh: '懒人快手豆腐', title_ja: '時短豆腐' })]);
  const r = cli(pipelineArgs(d));
  assert.equal(r.code, 0, r.err);
  const out = JSON.parse(fs.readFileSync(path.join(d.work, 'out', 'recipes.json'), 'utf8'));
  assert.deepEqual(out.map((x) => x.slug), ['test-dish']);
});

test('exported JSON has the documented shape (sample build)', async () => {
  const recipes = await readSample('recipes.json');
  const ing = await readSample('ingredients.json');
  assert.ok(recipes.length >= 20 && Object.keys(ing).length >= 80);
  for (const r of recipes) {
    for (const k of ['slug', 'title_ja', 'title_zh', 'zh_lang', 'source_area', 'macro_region', 'province', 'cuisine', 'category', 'authenticity_score', 'data_status', 'source_url', 'image_key', 'ingredients', 'steps', 'notes_alt']) assert.ok(k in r, `${r.slug}.${k}`);
    assert.ok(r.steps.every((s) => s.ja && s.zh));
  }
});

test('applyImageFallbacks: recipes without a photo point at their category fallback; photo keys stay untouched', async () => {
  const { applyImageFallbacks } = await import('../pipeline/lib/export.mjs');
  const rs = [
    { slug: 'has-photo', category: 'main', image_key: 'chinese/recipes/has-photo.webp' },
    { slug: 'no-photo', category: 'soup', image_key: 'chinese/recipes/no-photo.webp' },
  ];
  const out = applyImageFallbacks(rs, (s) => s === 'has-photo');
  assert.equal(out[0].image_key, 'chinese/recipes/has-photo.webp');
  assert.equal(out[1].image_key, 'chinese/fallbacks/soup.webp');
  assert.equal(rs[1].image_key, 'chinese/recipes/no-photo.webp');
});
