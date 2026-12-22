import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, dict, categories, regions, goodRecord, readJson } from './helpers.mjs';
import { normalizeAll } from '../pipeline/lib/build.mjs';
import { validateRecipes, KANA_RE } from '../pipeline/lib/validate.mjs';
import { extractRecipeFromHtml } from '../pipeline/lib/extract.mjs';
import { nameMatches, matchRecipes } from '../web/src/search.js';

const errCodes = (over) => {
  const n = normalizeAll([goodRecord(over)], dict(), regions());
  return validateRecipes(n.recipes, dict(), categories(), regions()).map((e) => e.code);
};

test('title_kana: a valid "カタカナ（説明）" pair passes (ー and ・ allowed)', () => {
  assert.deepEqual(errCodes({}), []);
  assert.deepEqual(errCodes({ title_kana: 'ホイコーロー', title_ja: 'ホイコーロー（ゆでた豚肉の四川風炒め）' }), []);
  assert.deepEqual(errCodes({ title_kana: 'ア・ラ・カルト', title_ja: 'ア・ラ・カルト（説明）' }), []);
});

test('title_kana: missing, non-katakana and badly formed title_ja are errors', () => {
  assert.ok(errCodes({ title_kana: undefined }).includes('MISSING_TITLE_KANA'));
  assert.ok(errCodes({ title_kana: '' }).includes('MISSING_TITLE_KANA'));
  for (const bad of ['まーぼー', 'mapo', 'Mapo', 'má pó', '麻婆', 'マーボー豆腐', 'マーボー ドウフ', 'マーボー（ドウフ）']) {
    assert.ok(errCodes({ title_kana: bad, title_ja: `${bad}（説明）` }).includes('BAD_TITLE_KANA'), bad);
  }
  // title_ja must be exactly "kana（gloss）"
  for (const ja of ['テストリョウリ', 'テストリョウリ（）', 'テスト料理', '（説明）テストリョウリ', 'テストリョウリ（説明）追加', 'テストリョウリ（入れ（子））', 'ホイコーロー（説明）']) {
    assert.ok(errCodes({ title_ja: ja }).includes('BAD_TITLE_JA_FORMAT'), ja);
  }
});

test('the KANA_RE contract', () => {
  assert.ok(KANA_RE.test('チンジャオロース') && KANA_RE.test('ダーパンジー') && KANA_RE.test('ヴァ'));
  assert.ok(!KANA_RE.test('ちんじゃお') && !KANA_RE.test('') && !KANA_RE.test('Qingjiao'));
});

test('extract draft carries an empty title_kana so a missing reading is visible', () => {
  const d = extractRecipeFromHtml('<html><body><h1>麻婆豆腐</h1></body></html>', { url: 'https://www.xiachufang.com/recipe/1/' });
  assert.ok('title_kana' in d && d.title_kana === '');
  assert.equal(d.title_ja, '');
  // an unreviewed draft must not pass validation
  assert.ok(errCodes({ title_kana: d.title_kana }).includes('MISSING_TITLE_KANA'));
});

// ---- the committed data and the reading table ----
const readings = readJson('data/title-readings.json');
const recordsOf = (dir) => fs.readdirSync(path.join(ROOT, 'data', dir)).filter((f) => f.endsWith('.json') && !f.startsWith('99-'))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', dir, f), 'utf8')).map((r) => ({ ...r, __f: `${dir}/${f}` })));

test('every dish in data/source and data/collected has a katakana reading and "kana（説明）" title_ja', () => {
  for (const dir of ['source', 'collected']) {
    const recs = recordsOf(dir);
    assert.ok(recs.length > 0, dir);
    for (const r of recs) {
      assert.ok(KANA_RE.test(r.title_kana ?? ''), `${r.__f}:${r.slug} title_kana=${r.title_kana}`);
      assert.match(r.title_ja, new RegExp(`^${r.title_kana}（[^（）]+）$`), `${r.slug} title_ja=${r.title_ja}`);
    }
  }
});

test('reading table: unique slugs, same dish ⇒ same reading, every group documented', () => {
  const seen = new Set();
  for (const g of readings) {
    assert.ok(KANA_RE.test(g.kana), g.id);
    assert.ok(g.desc && !/[（）]/.test(g.desc), `${g.id} desc`);
    assert.ok(['established', 'phonetic'].includes(g.basis), g.id);
    assert.ok(g.pinyin, `${g.id} pinyin`);
    for (const s of g.slugs) { assert.ok(!seen.has(s), `duplicate slug ${s}`); seen.add(s); }
  }
  const kanas = readings.map((g) => g.kana);
  assert.equal(new Set(kanas).size, kanas.length, 'two dishes share a reading');
  const bySlug = new Map(readings.flatMap((g) => g.slugs.map((s) => [s, g])));
  for (const dir of ['source', 'collected']) for (const r of recordsOf(dir)) {
    const g = bySlug.get(r.slug);
    assert.ok(g, `${r.slug} missing in data/title-readings.json`);
    assert.equal(r.title_ja, `${g.kana}（${g.desc}）`, `${r.slug}: record differs from the table (run node scripts/apply-titles.mjs)`);
  }
});

test('docs/furigana.md lists every slug with its reading', () => {
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'furigana.md'), 'utf8');
  for (const g of readings) for (const s of g.slugs) assert.ok(md.includes(`\`${s}\``) && md.includes(g.kana), `${s} / ${g.kana}`);
});

test('dish-name search: katakana, hiragana, Chinese (either script) and gloss words; all words must match', () => {
  const mapo = { slug: 'mapo', title_kana: 'マーボードウフ', title_ja: 'マーボードウフ（豆腐とひき肉の四川の煮込み）', title_zh: '麻婆豆腐' };
  const hui = { slug: 'hui', title_kana: 'ホイコーロー', title_ja: 'ホイコーロー（ゆでた豚肉の四川風炒め）', title_zh: '回鍋肉' };
  assert.ok(nameMatches(mapo, 'マーボー'));
  assert.ok(nameMatches(mapo, 'まーぼー'), 'hiragana input');
  assert.ok(nameMatches(mapo, 'マーボー　ドウフ'), 'full-width space, two words');
  assert.ok(nameMatches(mapo, '麻婆'));
  assert.ok(nameMatches(hui, '回锅肉') && nameMatches(hui, '回鍋肉'), 'Simplified and Traditional');
  assert.ok(nameMatches(hui, 'ひき肉') === false && nameMatches(mapo, 'ひき肉'), 'gloss text is searchable');
  assert.ok(!nameMatches(mapo, 'ホイコーロー') && !nameMatches(mapo, ''));
  assert.deepEqual(matchRecipes([{ ...mapo, ingredients: [] }, { ...hui, ingredients: [] }], new Set(), { name: 'ほいこー' }).map((m) => m.recipe.slug), ['hui']);
});
