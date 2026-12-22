// FR-04: strict validation. Pure functions → arrays of { code, where, message }.
import { leaksAlternative } from './steps.mjs';
import { EDITIONS, editionOfHost, hostOf } from '../../web/src/edition.js';
import { HANT_ONLY, HANS_ONLY, scriptOf } from '../../web/src/fold.js';

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// R2 is shared with the Italian project (bucket italian-recipe): EVERY Chinese key must live under chinese/.
export const R2_PREFIX = 'chinese/';
export const RECIPE_IMAGE_RE = /^chinese\/recipes\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
export const INGREDIENT_IMAGE_RE = /^chinese\/ingredients\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
export const MACRO_REGIONS = ['north', 'south', 'west', 'east'];
export const ZH_LANGS = ['zh-Hans', 'zh-Hant'];
export const SOURCE_AREAS = { mainland: 'zh-Hans', hongkong: 'zh-Hant', taiwan: 'zh-Hant' };
/** 料理名の読み: カタカナのみ（長音ー・中黒・は可）。ピンイン・ローマ字・ひらがな・漢字は不可。 */
export const KANA_RE = /^[ァ-ヶー・]+$/;
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

export function validateRegions(regions) {
  const errs = [];
  for (const k of MACRO_REGIONS) if (!regions.macro_regions?.[k]) errs.push({ code: 'BAD_REGION_TABLE', where: 'regions.json', message: `macro_region ${k} missing` });
  for (const [p, e] of Object.entries(regions.provinces ?? {})) {
    if (!MACRO_REGIONS.includes(e.macro_region)) errs.push({ code: 'BAD_REGION_TABLE', where: `province:${p}`, message: `macro_region ${e.macro_region}` });
    for (const f of ['label_ja', 'label_zh']) if (!nonEmpty(e[f])) errs.push({ code: 'BAD_REGION_TABLE', where: `province:${p}`, message: `missing ${f}` });
  }
  for (const [c, e] of Object.entries(regions.cuisines ?? {})) {
    if (!e.provinces?.length) errs.push({ code: 'BAD_REGION_TABLE', where: `cuisine:${c}`, message: 'provinces empty' });
    for (const p of e.provinces ?? []) if (!regions.provinces[p]) errs.push({ code: 'BAD_REGION_TABLE', where: `cuisine:${c}`, message: `unknown province ${p}` });
    const macros = new Set((e.provinces ?? []).map((p) => regions.provinces[p]?.macro_region));
    if (macros.size > 1) errs.push({ code: 'BAD_REGION_TABLE', where: `cuisine:${c}`, message: 'cuisine spans several macro regions' });
  }
  return errs;
}

export function validateDictionary(dictionary, categories, collisions = []) {
  const errs = [];
  for (const c of collisions) errs.push({ code: 'ALIAS_COLLISION', where: c.key, message: `alias "${c.key}" claimed by ${c.a} and ${c.b}` });
  for (const [canonical, e] of Object.entries(dictionary)) {
    const w = `ingredient:${canonical}`;
    if (!SLUG_RE.test(canonical)) errs.push({ code: 'BAD_CANONICAL', where: canonical, message: 'canonical must be kebab-case ascii' });
    for (const f of ['label_ja', 'label_zh', 'pinyin', 'category']) if (!nonEmpty(e[f])) errs.push({ code: 'MISSING_FIELD', where: w, message: `missing ${f}` });
    if (!Array.isArray(e.aliases)) errs.push({ code: 'MISSING_FIELD', where: w, message: 'aliases must be an array' });
    if (categories && e.category && !categories.ingredient_categories[e.category]) errs.push({ code: 'BAD_CATEGORY', where: w, message: `unknown ingredient category ${e.category}` });
    const key = e.image_key ?? `chinese/ingredients/${canonical}.webp`;
    if (!INGREDIENT_IMAGE_RE.test(key)) errs.push({ code: 'BAD_IMAGE_KEY', where: w, message: `image_key must be chinese/ingredients/<canonical>.webp (got ${key})` });
    // label_zh is Simplified; a Hant label is mandatory when the Simplified label contains characters that differ in Traditional.
    if (scriptOf(e.label_zh) === 'hant') errs.push({ code: 'LANG_MISMATCH', where: w, message: `label_zh must be Simplified (got ${e.label_zh})` });
    if (e.label_zh_hant && scriptOf(e.label_zh_hant) === 'hans') errs.push({ code: 'LANG_MISMATCH', where: w, message: `label_zh_hant must be Traditional (got ${e.label_zh_hant})` });
    if (!e.label_zh_hant && [...e.label_zh].some((ch) => HANS_ONLY.includes(ch))) errs.push({ code: 'MISSING_HANT', where: w, message: `label_zh "${e.label_zh}" has Simplified-only characters; add label_zh_hant` });
  }
  return errs;
}

/** Validate normalized recipes against the registered dictionary and region table. */
export function validateRecipes(recipes, dictionary, categories, regions) {
  const errs = [];
  const seen = new Map();
  for (const r of recipes) {
    const w = `recipe:${r.slug ?? '(no slug)'}`;
    if (!nonEmpty(r.slug) || !SLUG_RE.test(r.slug)) errs.push({ code: 'BAD_SLUG', where: w, message: 'slug missing or not kebab-case' });
    seen.set(r.slug, (seen.get(r.slug) ?? 0) + 1);
    for (const f of ['title_ja', 'title_zh', 'category', 'image_key', 'province']) {
      if (!nonEmpty(r[f])) errs.push({ code: 'MISSING_FIELD', where: w, message: `missing required field ${f}` });
    }
    // --- 料理名: title_kana = カタカナの読み、title_ja = 「title_kana（日本語の説明）」 ---
    if (!nonEmpty(r.title_kana)) errs.push({ code: 'MISSING_TITLE_KANA', where: w, message: 'title_kana (カタカナ読み) is required' });
    else {
      if (!KANA_RE.test(r.title_kana)) errs.push({ code: 'BAD_TITLE_KANA', where: w, message: `title_kana must be katakana only (ー・ allowed): ${r.title_kana}` });
      if (nonEmpty(r.title_ja) && !(r.title_ja.startsWith(`${r.title_kana}（`) && /^（[^（）]+）$/.test(r.title_ja.slice(r.title_kana.length)))) errs.push({ code: 'BAD_TITLE_JA_FORMAT', where: w, message: `title_ja must be "title_kana（日本語の説明）": ${r.title_ja}` });
    }
    // --- region ---
    if (nonEmpty(r.province)) {
      const p = regions.provinces[r.province];
      if (!p) errs.push({ code: 'BAD_PROVINCE', where: w, message: `unknown province ${r.province}` });
      else if (r.macro_region !== p.macro_region) errs.push({ code: 'REGION_MISMATCH', where: w, message: `macro_region ${r.macro_region} ≠ table value ${p.macro_region} for province ${r.province}` });
    }
    if (!MACRO_REGIONS.includes(r.macro_region)) errs.push({ code: 'BAD_MACRO_REGION', where: w, message: `macro_region must be one of ${MACRO_REGIONS.join('/')} (got ${r.macro_region})` });
    if (r.cuisine != null) {
      const c = regions.cuisines[r.cuisine];
      if (!c) errs.push({ code: 'BAD_CUISINE', where: w, message: `unknown cuisine ${r.cuisine}` });
      else if (!c.provinces.includes(r.province)) errs.push({ code: 'CUISINE_PROVINCE_MISMATCH', where: w, message: `cuisine ${r.cuisine} does not cover province ${r.province}` });
    }
    // --- language / script ---
    if (!ZH_LANGS.includes(r.zh_lang)) errs.push({ code: 'BAD_ZH_LANG', where: w, message: `zh_lang must be zh-Hans or zh-Hant (got ${r.zh_lang})` });
    if (!SOURCE_AREAS[r.source_area]) errs.push({ code: 'BAD_SOURCE_AREA', where: w, message: `source_area must be mainland/hongkong/taiwan (got ${r.source_area})` });
    else if (ZH_LANGS.includes(r.zh_lang) && SOURCE_AREAS[r.source_area] !== r.zh_lang) errs.push({ code: 'LANG_AREA_MISMATCH', where: w, message: `${r.source_area} sources are written in ${SOURCE_AREAS[r.source_area]}, record says ${r.zh_lang}` });
    // --- edition (出典の版): must be decidable from the data and agree with the source host / area ---
    if (r.edition == null || r.edition === '') errs.push({ code: 'EDITION_MISSING', where: w, message: 'edition could not be determined: the source host is not in the edition table — set "edition" explicitly on the record' });
    else if (!EDITIONS[r.edition]) errs.push({ code: 'BAD_EDITION', where: w, message: `edition must be ${Object.keys(EDITIONS).join('/')} (got ${r.edition})` });
    else {
      const area = EDITIONS[r.edition].area;
      if (area && SOURCE_AREAS[r.source_area] && r.source_area !== area) errs.push({ code: 'EDITION_AREA_MISMATCH', where: w, message: `edition ${r.edition} requires source_area ${area} (got ${r.source_area})` });
      const hostEdition = r.data_status === 'collected' ? editionOfHost(hostOf(r.source_url)) : null;
      if (hostEdition && hostEdition !== r.edition) errs.push({ code: 'EDITION_HOST_MISMATCH', where: w, message: `source host ${hostOf(r.source_url)} belongs to edition ${hostEdition}, record says ${r.edition}` });
    }
    const zhText = [r.title_zh, ...(r.steps ?? []).map((s) => s.zh)].join('');
    const sc = scriptOf(zhText);
    if (r.zh_lang === 'zh-Hans' && (sc === 'hant' || sc === 'mixed')) errs.push({ code: 'LANG_MISMATCH', where: w, message: `zh_lang is zh-Hans but the Chinese text contains Traditional-only characters (${[...zhText].filter((c) => HANT_ONLY.includes(c)).slice(0, 4).join('')})` });
    if (r.zh_lang === 'zh-Hant' && (sc === 'hans' || sc === 'mixed')) errs.push({ code: 'LANG_MISMATCH', where: w, message: `zh_lang is zh-Hant but the Chinese text contains Simplified-only characters (${[...zhText].filter((c) => HANS_ONLY.includes(c)).slice(0, 4).join('')})` });
    // --- provenance ---
    if (!['sample', 'collected'].includes(r.data_status)) errs.push({ code: 'BAD_DATA_STATUS', where: w, message: `data_status must be sample or collected (got ${r.data_status})` });
    if (r.data_status === 'collected' && !nonEmpty(r.source_url)) errs.push({ code: 'MISSING_SOURCE_URL', where: w, message: 'source_url is required for collected data (null is allowed only for data_status "sample")' });
    if (nonEmpty(r.source_url) && !/^https:\/\/[^\s]+$/.test(r.source_url)) errs.push({ code: 'BAD_SOURCE_URL', where: w, message: `source_url must be https URL: ${r.source_url}` });
    if (r.source_url != null && !nonEmpty(r.source_url)) errs.push({ code: 'BAD_SOURCE_URL', where: w, message: 'source_url must be null or an https URL' });
    if (nonEmpty(r.category) && categories && !categories.recipe_categories[r.category]) errs.push({ code: 'BAD_CATEGORY', where: w, message: `unknown recipe category ${r.category}` });
    if (!Number.isInteger(r.authenticity_score) || r.authenticity_score < 1 || r.authenticity_score > 5) errs.push({ code: 'BAD_SCORE', where: w, message: `authenticity_score must be integer 1-5 (got ${JSON.stringify(r.authenticity_score)})` });
    if (nonEmpty(r.image_key)) {
      if (!RECIPE_IMAGE_RE.test(r.image_key)) errs.push({ code: 'BAD_IMAGE_KEY', where: w, message: `image_key must be chinese/recipes/<slug>.webp (got ${r.image_key})` });
      else if (nonEmpty(r.slug) && r.image_key !== `chinese/recipes/${r.slug}.webp`) errs.push({ code: 'BAD_IMAGE_KEY', where: w, message: `image_key must equal chinese/recipes/${r.slug}.webp (got ${r.image_key})` });
    }
    if (!Array.isArray(r.ingredients) || r.ingredients.length === 0) errs.push({ code: 'MISSING_FIELD', where: w, message: 'ingredients must be a non-empty array' });
    else {
      const seenIng = new Set();
      let required = 0;
      for (const [i, ing] of r.ingredients.entries()) {
        if (!ing.canonical) errs.push({ code: 'UNREGISTERED_CANONICAL', where: w, message: `ingredient #${i + 1} "${ing.unresolved_name ?? ''}" could not be normalized` });
        else if (!dictionary[ing.canonical]) errs.push({ code: 'UNREGISTERED_CANONICAL', where: w, message: `canonical "${ing.canonical}" is not registered in ingredients` });
        if (ing.canonical && seenIng.has(ing.canonical)) errs.push({ code: 'DUPLICATE_INGREDIENT', where: w, message: `canonical "${ing.canonical}" listed twice` });
        seenIng.add(ing.canonical);
        if (typeof ing.required !== 'boolean') errs.push({ code: 'MISSING_FIELD', where: w, message: `ingredient #${i + 1} required must be boolean` });
        else if (ing.required) required++;
        if (!nonEmpty(ing.amount_label)) errs.push({ code: 'MISSING_FIELD', where: w, message: `ingredient #${i + 1} (${ing.canonical}) missing amount_label` });
      }
      if (required === 0) errs.push({ code: 'NO_REQUIRED_INGREDIENT', where: w, message: 'at least one required ingredient is needed' });
    }
    if (!Array.isArray(r.steps) || r.steps.length === 0) errs.push({ code: 'MISSING_FIELD', where: w, message: 'steps must be a non-empty array of {ja, zh}' });
    else for (const [i, s] of r.steps.entries()) {
      if (!nonEmpty(s?.ja) || !nonEmpty(s?.zh)) errs.push({ code: 'MISSING_STEP_LANG', where: w, message: `step ${i + 1} needs both ja (Japanese) and zh (original Chinese)` });
      else if (leaksAlternative(s)) errs.push({ code: 'NOTES_IN_STEPS', where: w, message: `step ${i + 1} contains alternative/substitute commentary — move it to notes_alt` });
    }
    if (!Array.isArray(r.notes_alt) || r.notes_alt.some((s) => !nonEmpty(s))) errs.push({ code: 'MISSING_FIELD', where: w, message: 'notes_alt must be an array of non-empty strings (may be empty)' });
  }
  for (const [slug, n] of seen) if (n > 1) errs.push({ code: 'DUPLICATE_SLUG', where: `recipe:${slug}`, message: `slug appears ${n} times (the same dish from another edition is a separate recipe: give the mainland one a "-cn" suffix)` });
  return errs;
}

/** Post-load checks run as SQL against the SQLite database (second line of defence). */
export function validateDb(db) {
  const errs = [];
  const q = (sql) => db.prepare(sql).all();
  for (const r of q(`SELECT slug, COUNT(*) n FROM recipes GROUP BY slug HAVING n > 1`)) errs.push({ code: 'DUPLICATE_SLUG', where: `recipe:${r.slug}`, message: 'duplicate slug in db' });
  for (const r of q(`SELECT ri.recipe_slug s, ri.canonical c FROM recipe_ingredients ri LEFT JOIN ingredients i ON i.canonical = ri.canonical WHERE i.canonical IS NULL`)) errs.push({ code: 'UNREGISTERED_CANONICAL', where: `recipe:${r.s}`, message: `canonical "${r.c}" not in ingredients table` });
  for (const r of q(`SELECT ri.recipe_slug s FROM recipe_ingredients ri LEFT JOIN recipes r ON r.slug = ri.recipe_slug WHERE r.slug IS NULL`)) errs.push({ code: 'ORPHAN_ROW', where: `recipe:${r.s}`, message: 'recipe_ingredients row without recipe' });
  for (const r of q(`SELECT slug FROM recipes WHERE edition NOT IN ('mainland','taiwan','hongkong','wiki')`)) errs.push({ code: 'BAD_EDITION', where: `recipe:${r.slug}`, message: 'invalid edition in db' });
  for (const r of q(`SELECT slug FROM recipes WHERE slug='' OR title_ja='' OR title_kana='' OR title_zh='' OR province='' OR image_key='' OR steps_json='[]'`)) errs.push({ code: 'MISSING_FIELD', where: `recipe:${r.slug}`, message: 'empty required column' });
  for (const r of q(`SELECT slug FROM recipes WHERE data_status='collected' AND (source_url IS NULL OR source_url='')`)) errs.push({ code: 'MISSING_SOURCE_URL', where: `recipe:${r.slug}`, message: 'collected recipe without source_url' });
  for (const r of q(`SELECT slug FROM recipes WHERE image_key NOT LIKE 'chinese/recipes/%'`)) errs.push({ code: 'BAD_IMAGE_KEY', where: `recipe:${r.slug}`, message: 'image_key outside chinese/' });
  for (const r of q(`SELECT canonical FROM ingredients WHERE image_key NOT LIKE 'chinese/ingredients/%'`)) errs.push({ code: 'BAD_IMAGE_KEY', where: `ingredient:${r.canonical}`, message: 'image_key outside chinese/' });
  for (const r of q(`SELECT slug, authenticity_score s FROM recipes WHERE typeof(authenticity_score) != 'integer' OR authenticity_score NOT BETWEEN 1 AND 5`)) errs.push({ code: 'BAD_SCORE', where: `recipe:${r.slug}`, message: `score ${r.s}` });
  for (const r of q(`SELECT slug FROM recipes r WHERE NOT EXISTS (SELECT 1 FROM recipe_ingredients ri WHERE ri.recipe_slug = r.slug AND ri.required = 1)`)) errs.push({ code: 'NO_REQUIRED_INGREDIENT', where: `recipe:${r.slug}`, message: 'no required ingredient rows' });
  return errs;
}

export function printErrors(errs, log = console.error) {
  const by = {};
  for (const e of errs) (by[e.code] ??= []).push(e);
  for (const [code, list] of Object.entries(by).sort()) {
    log(`  ✖ ${code}: ${list.length}`);
    for (const e of list.slice(0, 20)) log(`      - ${e.where}: ${e.message}`);
    if (list.length > 20) log(`      … ${list.length - 20} more`);
  }
}
