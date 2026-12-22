// Pure search / match / sort logic (no DOM) — unit-tested in tests/web-search.test.mjs.
import { fold } from './fold.js';

export { fold };

/** Build the autocomplete index from ingredients.json (label_ja, label_zh, label_zh_hant, pinyin, canonical, every alias). */
export function buildIndex(ingredients) {
  return Object.entries(ingredients).map(([canonical, i]) => ({
    canonical,
    fields: [
      { text: fold(i.label_ja), raw: i.label_ja, kind: 'ja' },
      { text: fold(i.label_zh), raw: i.label_zh, kind: 'zh' },
      ...(i.label_zh_hant ? [{ text: fold(i.label_zh_hant), raw: i.label_zh_hant, kind: 'zh-Hant' }] : []),
      { text: fold(i.pinyin), raw: i.pinyin, kind: 'pinyin' },
      { text: fold(canonical), raw: canonical, kind: 'canonical' },
      ...i.aliases.map((a) => ({ text: fold(a), raw: a, kind: 'alias' })),
    ],
  }));
}

/** Ranked suggestions: exact (0) < prefix (1) < substring (2). Returns [{canonical, hit, rank}]. */
export function suggest(index, query, exclude = new Set(), limit = 8) {
  const q = fold(query);
  if (!q) return [];
  const minSub = /[^\x00-\x7f]/.test(q) ? 1 : 3; // one CJK character is a meaningful substring; Latin needs 3
  const out = [];
  for (const entry of index) {
    if (exclude.has(entry.canonical)) continue;
    let best = null;
    for (const f of entry.fields) {
      let rank = null;
      if (f.text === q) rank = 0;
      else if (f.text.startsWith(q)) rank = 1;
      else if ([...q].length >= 2 && f.text.includes(q)) rank = 2;
      else if (/^[a-z]$/.test(q) === false && /[㐀-鿿]/.test(q) === false && q.length >= 3 && f.text.includes(q)) rank = 2;
      if (rank !== null && (!best || rank < best.rank)) best = { rank, hit: f };
    }
    if (best) out.push({ canonical: entry.canonical, rank: best.rank, hit: best.hit });
  }
  out.sort((a, b) => a.rank - b.rank || (a.canonical < b.canonical ? -1 : 1));
  return out.slice(0, limit);
}

/**
 * Match every recipe against the selected ingredient set.
 * rate = matchedRequired / totalRequired ; missing = required ingredients not selected.
 * Filters: macro (north/south/west/east), cuisine (key), category (course).
 */
export function matchRecipes(recipes, selected, { macro = '', cuisine = '', category = '' } = {}) {
  const out = [];
  for (const recipe of recipes) {
    if (macro && recipe.macro_region !== macro) continue;
    if (cuisine && recipe.cuisine !== cuisine) continue;
    if (category && recipe.category !== category) continue;
    const required = recipe.ingredients.filter((i) => i.required);
    const optional = recipe.ingredients.filter((i) => !i.required);
    const missing = required.filter((i) => !selected.has(i.canonical)).map((i) => i.canonical);
    const matchedRequired = required.length - missing.length;
    const matchedOptional = optional.filter((i) => selected.has(i.canonical)).length;
    const touches = recipe.ingredients.some((i) => selected.has(i.canonical));
    out.push({
      recipe, matchedRequired, totalRequired: required.length, missing, matchedOptional, totalOptional: optional.length,
      rate: required.length ? matchedRequired / required.length : 0, touches,
    });
  }
  // With a selection, hide dishes sharing no ingredient at all.
  return selected.size ? out.filter((m) => m.touches) : out;
}

export const SORTS = {
  match: '一致率が高い順',
  missing: '不足が少ない順',
  authenticity: '伝統度が高い順',
  name: '料理名（日本語）順',
};

export function sortResults(list, sort) {
  const byName = (a, b) => a.recipe.title_ja.localeCompare(b.recipe.title_ja, 'ja');
  const cmp = {
    match: (a, b) => b.rate - a.rate || a.missing.length - b.missing.length || b.recipe.authenticity_score - a.recipe.authenticity_score || byName(a, b),
    missing: (a, b) => a.missing.length - b.missing.length || b.rate - a.rate || b.recipe.authenticity_score - a.recipe.authenticity_score || byName(a, b),
    authenticity: (a, b) => b.recipe.authenticity_score - a.recipe.authenticity_score || b.rate - a.rate || a.missing.length - b.missing.length || byName(a, b),
    name: byName,
  }[sort] ?? byName;
  return [...list].sort(cmp);
}

/** Cuisines selectable for a macro region ('' = every cuisine that occurs in the data), as [key, entry] pairs. */
export function cuisinesFor(regions, recipes, macro = '') {
  const used = new Set(recipes.filter((r) => !macro || r.macro_region === macro).map((r) => r.cuisine).filter(Boolean));
  return Object.entries(regions.cuisines).filter(([k]) => used.has(k));
}

/** Label of an ingredient in the script of the recipe being shown (Traditional for zh-Hant recipes when available). */
export function zhLabel(ingredient, zhLang) {
  return zhLang === 'zh-Hant' && ingredient.label_zh_hant ? ingredient.label_zh_hant : ingredient.label_zh;
}

/** Image URL resolution (§5.3): R2_BASE_URL + "/" + image_key, plus the ordered fallback chain (all under chinese/). */
export function imageChain(base, key, category) {
  const b = String(base ?? '').replace(/\/+$/, '');
  return [`${b}/${key}`, `${b}/chinese/fallbacks/${category}.webp`, `${b}/chinese/fallbacks/recipe.webp`];
}
