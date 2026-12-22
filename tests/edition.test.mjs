import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tmp, dict, categories, regions, cli, goodRecord, writeSource, pipelineArgs } from './helpers.mjs';
import { EDITIONS, EDITION_ORDER, editionOfHost, deriveEdition } from '../web/src/edition.js';
import { normalizeAll } from '../pipeline/lib/build.mjs';
import { validateRecipes } from '../pipeline/lib/validate.mjs';
import { matchRecipes, sortResults, editionCounts } from '../web/src/search.js';
import { extractRecipeFromHtml } from '../pipeline/lib/extract.mjs';

const WIKI_HK = 'https://zh.wikibooks.org/zh-hk/%E9%A3%9F%E8%B0%B1/x';
const collected = (over = {}) => goodRecord({ data_status: 'collected', ...over });
const run = (recs) => {
  const n = normalizeAll(recs, dict(), regions());
  return { n, errs: validateRecipes(n.recipes, dict(), categories(), regions()) };
};
const codes = (errs) => errs.map((e) => e.code);

test('host table: each source maps to exactly one edition; unknown hosts are not guessed', () => {
  assert.equal(editionOfHost('www.xiachufang.com'), 'mainland');
  assert.equal(editionOfHost('www.douguo.com'), 'mainland');
  assert.equal(editionOfHost('home.meishichina.com'), 'mainland');
  assert.equal(editionOfHost('baike.baidu.com'), 'mainland');
  assert.equal(editionOfHost('www.visitbeijing.com.cn'), 'mainland');
  assert.equal(editionOfHost('icook.tw'), 'taiwan');
  assert.equal(editionOfHost('food.ltn.com.tw'), 'taiwan');
  assert.equal(editionOfHost('www.christinesrecipes.com'), 'hongkong');
  assert.equal(editionOfHost('cook1cook.com'), 'hongkong');
  assert.equal(editionOfHost('zh.wikibooks.org'), 'wiki');
  assert.equal(editionOfHost('zh.wikipedia.org'), 'wiki');
  assert.equal(editionOfHost('example.com'), null);
  assert.equal(editionOfHost(''), null);
  assert.deepEqual([...EDITION_ORDER].sort(), Object.keys(EDITIONS).sort());
});

test('derivation: explicit > host (collected) > source_area (sample only)', () => {
  assert.equal(deriveEdition({ data_status: 'collected', source_url: 'https://www.xiachufang.com/recipe/1/' }), 'mainland');
  assert.equal(deriveEdition({ data_status: 'collected', source_url: 'https://example.com/x', source_area: 'mainland' }), null, 'no guessing from source_area for collected data');
  assert.equal(deriveEdition({ data_status: 'collected', source_url: 'https://example.com/x', edition: 'mainland' }), 'mainland');
  assert.equal(deriveEdition({ data_status: 'sample', source_url: null, source_area: 'taiwan' }), 'taiwan');
});

test('multi-region Wikibooks is its own edition, whatever the /zh-hk/ /zh-tw/ /zh-cn/ URL variant or script says', () => {
  const recs = [
    collected({ slug: 'wiki-hk', source_url: WIKI_HK, edition: undefined, source_area: 'hongkong', zh_lang: 'zh-Hant', title_zh: '熱乾麵', steps: [{ ja: 'a', zh: '燒水' }] }),
    collected({ slug: 'wiki-cn', source_url: 'https://zh.wikibooks.org/zh-cn/x', edition: undefined }),
  ];
  const { n, errs } = run(recs);
  assert.deepEqual(errs, []);
  assert.deepEqual(n.recipes.map((r) => r.edition), ['wiki', 'wiki']);
});

test('same dish from different editions is allowed as separate recipes (-cn slug); equal slugs are rejected', () => {
  const tw = collected({ slug: 'hong-shao-rou', source_url: 'https://icook.tw/recipes/1', source_area: 'taiwan', edition: undefined, zh_lang: 'zh-Hant', title_zh: '紅燒肉', steps: [{ ja: 'a', zh: '熱鍋' }] });
  const cn = collected({ slug: 'hong-shao-rou-cn', source_url: 'https://www.xiachufang.com/recipe/2/', edition: undefined, title_zh: '红烧肉' });
  const { n, errs } = run([tw, cn]);
  assert.deepEqual(errs, []);
  assert.deepEqual(n.recipes.map((r) => [r.slug, r.edition]), [['hong-shao-rou', 'taiwan'], ['hong-shao-rou-cn', 'mainland']]);
  assert.ok(codes(run([tw, { ...cn, slug: 'hong-shao-rou' }]).errs).includes('DUPLICATE_SLUG'));
});

test('validation: missing / invalid / contradicting editions are errors', () => {
  const unknownHost = collected({ edition: undefined });
  assert.ok(codes(run([unknownHost]).errs).includes('EDITION_MISSING'), 'collected + unknown host + no explicit edition');
  assert.ok(codes(run([collected({ edition: 'shanghai' })]).errs).includes('BAD_EDITION'));
  assert.ok(codes(run([collected({ edition: 'taiwan' })]).errs).includes('EDITION_AREA_MISMATCH'), 'edition taiwan but source_area mainland');
  assert.ok(codes(run([collected({ source_url: 'https://icook.tw/recipes/9', edition: 'mainland' })]).errs).includes('EDITION_HOST_MISMATCH'));
  assert.ok(codes(run([collected({ source_url: 'https://www.xiachufang.com/recipe/9/', edition: 'taiwan', source_area: 'taiwan', zh_lang: 'zh-Hant', title_zh: '測試菜', steps: [{ ja: 'a', zh: '熱鍋' }] })]).errs).includes('EDITION_HOST_MISMATCH'));
  // direct: a normalized recipe without the field
  const { n } = run([collected({ edition: 'mainland' })]);
  const stripped = n.recipes.map(({ edition, ...r }) => r);
  assert.ok(codes(validateRecipes(stripped, dict(), categories(), regions())).includes('EDITION_MISSING'));
});

test('end-to-end: the CLI rejects an undecidable edition and exports `edition` otherwise', () => {
  const bad = { source: tmp('src-'), work: tmp('work-') };
  writeSource(bad.source, [collected({ edition: undefined })]);
  const r = cli(pipelineArgs(bad));
  assert.notEqual(r.code, 0);
  assert.match(r.err + r.out, /EDITION_MISSING/);
  const ok = { source: tmp('src-'), work: tmp('work-') };
  writeSource(ok.source, [collected({ source_url: 'https://www.douguo.com/cookbook/1.html', edition: undefined })]);
  const g = cli(pipelineArgs(ok));
  assert.equal(g.code, 0, g.err + g.out);
  const out = JSON.parse(fs.readFileSync(path.join(ok.work, 'out', 'recipes.json'), 'utf8'));
  assert.equal(out[0].edition, 'mainland');
});

test('the draft extractor carries an edition hint only for hosts it knows', () => {
  const html = '<html><body><h1>红烧肉</h1></body></html>';
  assert.equal(extractRecipeFromHtml(html, { url: 'https://www.xiachufang.com/recipe/1/' }).edition, 'mainland');
  assert.equal(extractRecipeFromHtml(html, { url: 'https://example.com/1' }).edition, null);
});

test('UI logic: edition filter combines with the macro region; counts follow; same dish sorts by edition', () => {
  const mk = (slug, edition, macro, title = '紅焼肉') => ({ slug, edition, macro_region: macro, cuisine: null, category: 'main', title_ja: title, authenticity_score: 4, ingredients: [{ canonical: 'pork-belly', required: true, amount_label: '1' }] });
  const rs = [mk('a-cn', 'mainland', 'east'), mk('a', 'taiwan', 'east'), mk('b-cn', 'mainland', 'west', '麻婆豆腐'), mk('c', 'wiki', 'north', '北京烤鴨')];
  const sel = new Set();
  assert.equal(matchRecipes(rs, sel, { edition: 'mainland' }).length, 2);
  assert.deepEqual(matchRecipes(rs, sel, { edition: 'mainland', macro: 'east' }).map((m) => m.recipe.slug), ['a-cn']);
  assert.equal(matchRecipes(rs, sel, { edition: 'taiwan', macro: 'west' }).length, 0);
  assert.equal(matchRecipes(rs, sel).length, 4);
  assert.deepEqual(editionCounts(rs), [['mainland', 2], ['taiwan', 1], ['wiki', 1]]);
  assert.deepEqual(editionCounts(rs, 'east'), [['mainland', 1], ['taiwan', 1], ['wiki', 0]]);
  const sorted = sortResults(matchRecipes(rs, sel, { macro: 'east' }), 'name').map((m) => m.recipe.slug);
  assert.deepEqual(sorted, ['a-cn', 'a']);
});
