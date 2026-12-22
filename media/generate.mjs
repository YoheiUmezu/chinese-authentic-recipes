#!/usr/bin/env node
// Generates all WebP media into web/public/media. EVERY output path lives under chinese/ (recipes/, ingredients/, fallbacks/),
// so the keys can be uploaded to the shared R2 bucket without touching the Italian project's objects.
// - Placeholders (non-photographic) for every key without a real photo.
// - Real photos: put originals at <originals>/recipes/<slug>.(jpg|png|webp) or <originals>/ingredients/<canonical>.*
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { svgToWebp, photoToWebp, SIZES } from './convert.mjs';
import { ingredientSvg, recipeSvg, fallbackSvg } from './art.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values: o } = parseArgs({ options: {
  data: { type: 'string', default: path.join(ROOT, 'web/public/data') },
  out: { type: 'string', default: path.join(ROOT, 'web/public/media') },
  originals: { type: 'string', default: path.join(ROOT, 'media/originals') },
  quiet: { type: 'boolean', default: false },
} });

const REAL_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
const findOriginal = (kind, name) => REAL_EXT.map((e) => path.join(o.originals, kind, name + e)).find((p) => fs.existsSync(p));

/** Seal glyph for a recipe: first character of the cuisine label (e.g. 川菜 → 川), else of the province label. */
export function cuisineGlyph(recipe, regions) {
  const c = regions.cuisines[recipe.cuisine];
  const label = recipe.zh_lang === 'zh-Hant' ? (c?.label_zh_hant ?? c?.label_zh) : c?.label_zh;
  const prov = regions.provinces[recipe.province];
  const provLabel = recipe.zh_lang === 'zh-Hant' ? (prov?.label_zh_hant ?? prov?.label_zh) : prov?.label_zh;
  return [...(label ?? provLabel ?? '菜')][0];
}

export async function generateMedia({ data = o.data, out = o.out } = {}) {
  const recipes = JSON.parse(fs.readFileSync(path.join(data, 'recipes.json'), 'utf8'));
  const ingredients = JSON.parse(fs.readFileSync(path.join(data, 'ingredients.json'), 'utf8'));
  const categories = JSON.parse(fs.readFileSync(path.join(data, 'categories.json'), 'utf8'));
  const regions = JSON.parse(fs.readFileSync(path.join(data, 'regions.json'), 'utf8'));
  const stats = { recipes: 0, ingredients: 0, fallbacks: 0, photos: 0, written: 0 };
  const note = (w) => { if (w) stats.written++; };

  for (const r of recipes) {
    const file = path.join(out, r.image_key);
    const real = findOriginal('recipes', r.slug);
    if (real) { note(await photoToWebp(real, file, SIZES.recipe)); stats.photos++; }
    else note(await svgToWebp(recipeSvg({ ...r, cuisineGlyph: cuisineGlyph(r, regions) }, SIZES.recipe.width, SIZES.recipe.height), file));
    stats.recipes++;
  }
  for (const [canonical, i] of Object.entries(ingredients)) {
    const file = path.join(out, i.image_key);
    const real = findOriginal('ingredients', canonical);
    if (real) { note(await photoToWebp(real, file, SIZES.ingredient)); stats.photos++; }
    else note(await svgToWebp(ingredientSvg(i, SIZES.ingredient.width), file));
    stats.ingredients++;
  }
  const fb = (key) => path.join(out, 'chinese', 'fallbacks', `${key}.webp`);
  for (const [key, label] of Object.entries(categories.ingredient_categories)) {
    note(await svgToWebp(fallbackSvg({ key, label, kind: 'ingredient' }, SIZES.fallbackCategory.width, SIZES.fallbackCategory.height), fb(key)));
    stats.fallbacks++;
  }
  for (const [key, label] of Object.entries(categories.recipe_categories)) {
    note(await svgToWebp(fallbackSvg({ key, label, kind: 'course' }, SIZES.fallbackCourse.width, SIZES.fallbackCourse.height), fb(key)));
    stats.fallbacks++;
  }
  note(await svgToWebp(fallbackSvg({ key: 'recipe', label: '中華料理', kind: 'recipe' }, SIZES.fallbackCourse.width, SIZES.fallbackCourse.height), fb('recipe')));
  stats.fallbacks++;
  return stats;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await generateMedia();
  if (!o.quiet) console.log(`media: recipes=${s.recipes} ingredients=${s.ingredients} fallbacks=${s.fallbacks} real-photos=${s.photos} (files written this run: ${s.written}) → ${path.relative(process.cwd(), o.out)}`);
}
