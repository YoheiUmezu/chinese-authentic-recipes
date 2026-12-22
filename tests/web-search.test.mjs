import test from 'node:test';
import assert from 'node:assert/strict';
import { readSample } from './helpers.mjs';
import { buildIndex, suggest, matchRecipes, cuisinesFor, imageChain, zhLabel } from '../web/src/search.js';

// The committed sample (data/source) is built into a temp dir: web/public/data/{recipes,ingredients}.json are gitignored.
const ings = await readSample('ingredients.json');
const recipes = await readSample('recipes.json');
const regions = await readSample('regions.json');
const index = buildIndex(ings);
const top = (q) => suggest(index, q)[0]?.canonical;

test('ingredient suggest: Japanese / Simplified / Traditional / pinyin / katakana-hiragana', () => {
  assert.equal(top('豆腐') != null, true);
  assert.equal(top('花椒'), 'sichuan-pepper');
  assert.equal(top('huajiao'), 'sichuan-pepper');
  assert.equal(top('huājiāo'), 'sichuan-pepper');
  assert.equal(top('雞'), top('鸡'));
  assert.equal(top('豆瓣醬'), 'doubanjiang');
  assert.equal(top('ねぎ'), top('ネギ'));
  assert.equal(top('wuhuarou'), 'pork-belly');
  assert.deepEqual(suggest(index, 'zzzzzz'), []);
});

test('reverse lookup: rate = matched required / total required; missing listed; sorted data intact', () => {
  const mapo = recipes.find((r) => r.slug === 'mapo-doufu');
  const req = mapo.ingredients.filter((i) => i.required);
  const sel = new Set([req[0].canonical, req[1].canonical]);
  const m = matchRecipes(recipes, sel).find((x) => x.recipe.slug === 'mapo-doufu');
  assert.equal(m.matchedRequired, 2);
  assert.equal(m.totalRequired, req.length);
  assert.equal(m.missing.length, req.length - 2);
  assert.ok(Math.abs(m.rate - 2 / req.length) < 1e-9);
  assert.ok(matchRecipes(recipes, sel).every((x) => x.touches), 'dishes sharing nothing are hidden when something is selected');
  assert.equal(matchRecipes(recipes, new Set()).length, recipes.length);
});

test('region filters: macro region and cuisine combine', () => {
  for (const macro of ['north', 'south', 'west', 'east']) {
    const list = matchRecipes(recipes, new Set(), { macro });
    assert.ok(list.length >= 5, macro);
    assert.ok(list.every((x) => x.recipe.macro_region === macro));
  }
  const sc = matchRecipes(recipes, new Set(), { cuisine: 'sichuan' });
  assert.ok(sc.length >= 3 && sc.every((x) => x.recipe.cuisine === 'sichuan'));
  assert.equal(matchRecipes(recipes, new Set(), { macro: 'north', cuisine: 'sichuan' }).length, 0);
  assert.ok(cuisinesFor(regions, recipes, 'west').length >= 1);
});

test('zh label follows script; image chain stays under chinese/', () => {
  const withHant = Object.values(ings).find((i) => i.label_zh_hant);
  if (withHant) assert.equal(zhLabel(withHant, 'zh-Hant'), withHant.label_zh_hant);
  assert.equal(zhLabel({ label_zh: '鸡' }, 'zh-Hant'), '鸡');
  const chain = imageChain('/media/', 'chinese/recipes/x.webp', 'recai');
  assert.deepEqual(chain, ['/media/chinese/recipes/x.webp', '/media/chinese/fallbacks/recai.webp', '/media/chinese/fallbacks/recipe.webp']);
});
