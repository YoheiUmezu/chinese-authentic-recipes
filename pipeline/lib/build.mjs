// Loads source records, applies authenticity filter, normalizes ingredients, formats steps, resolves region metadata.
import fs from 'node:fs';
import path from 'node:path';
import { buildResolver } from './normalize.mjs';
import { checkAuthenticity, finalScore } from './authenticity.mjs';
import { formatSteps } from './steps.mjs';
import { deriveEdition } from '../../web/src/edition.js';

/** Read every *.json under dir (object or array of objects). Sorted for determinism. */
export function loadSourceRecords(dir) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const records = [];
  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const r of Array.isArray(data) ? data : [data]) records.push({ ...r, __file: f });
  }
  return records;
}

export function loadRegions(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function normalizeRecord(rec, dictionary, resolver, regions) {
  const merged = new Map();
  const unresolved = [];
  for (const ing of rec.ingredients ?? []) {
    const canonical = ing.canonical ?? resolver.resolve(ing.name);
    if (!canonical) unresolved.push(ing.name ?? '(no name)');
    const key = canonical ?? `__unresolved:${ing.name}`;
    const required = ing.required !== false;
    if (merged.has(key)) {
      const m = merged.get(key);
      m.required = m.required || required;
      if (ing.amount_label && !m.amount_label.includes(ing.amount_label)) m.amount_label += `／${ing.amount_label}`;
    } else {
      merged.set(key, { canonical: canonical ?? null, required, amount_label: ing.amount_label ?? '', ...(canonical ? {} : { unresolved_name: ing.name }) });
    }
  }
  const sc = finalScore(rec);
  const province = rec.province ?? null;
  return {
    recipe: {
      slug: rec.slug,
      title_ja: rec.title_ja,
      title_kana: rec.title_kana,
      title_zh: rec.title_zh,
      zh_lang: rec.zh_lang,
      source_area: rec.source_area,
      edition: deriveEdition({ ...rec, data_status: rec.data_status ?? 'collected' }),
      macro_region: province ? regions.provinces[province]?.macro_region ?? null : null, // derived from the single province table
      province,
      cuisine: rec.cuisine ?? null,
      category: rec.category,
      authenticity_score: sc.score,
      data_status: rec.data_status ?? 'collected',
      source_url: rec.source_url ?? null,
      source_name: rec.source_name ?? '',
      image_key: rec.image_key ?? `chinese/recipes/${rec.slug}.webp`,
      ingredients: [...merged.values()],
      steps: formatSteps(rec.steps),
      notes_alt: rec.notes_alt ?? [],
    },
    meta: { source_name: rec.source_name ?? '', computed_score: sc.computed, score_parts: sc.parts, score_override: sc.override, unresolved, file: rec.__file, declared_macro_region: rec.macro_region ?? null },
  };
}

/** Full normalization stage → {recipes, excluded, metas, collisions}. */
export function normalizeAll(sourceRecords, dictionary, regions) {
  const resolver = buildResolver(dictionary);
  const recipes = [];
  const excluded = [];
  const metas = {};
  for (const rec of sourceRecords) {
    const verdict = checkAuthenticity(rec);
    // curator override: `"exclude": true` (+ optional `exclude_reason`) marks shortcut/light/substitute variants
    if (rec.exclude === true) { verdict.hits.push({ rule: 'curated-exclude', why: rec.exclude_reason ?? '採録者判断による除外', term: 'exclude:true', field: 'curation' }); verdict.excluded = true; }
    if (verdict.excluded) {
      excluded.push({ slug: rec.slug ?? '(none)', title_zh: rec.title_zh ?? '', title_ja: rec.title_ja ?? '', file: rec.__file, hits: verdict.hits });
      continue;
    }
    const { recipe, meta } = normalizeRecord(rec, dictionary, resolver, regions);
    recipes.push(recipe);
    // duplicate slugs keep both entries (the validator must see and reject them)
    (metas[recipe.slug] ??= []).push(meta);
  }
  return { recipes, excluded, metas, collisions: resolver.collisions };
}

export function excludedReportMarkdown(excluded, total) {
  const lines = ['# 除外レポート（正統派フィルタ / FR-02）', '', `- 入力レコード: ${total}`, `- 除外: ${excluded.length}`, `- 採用: ${total - excluded.length}`, ''];
  if (!excluded.length) lines.push('除外対象はありません。');
  else {
    lines.push('| slug | 中国語名 | 除外理由（ルール: 検出語 @ フィールド） |', '| --- | --- | --- |');
    for (const e of excluded) lines.push(`| ${e.slug} | ${e.title_zh} | ${e.hits.map((h) => `${h.rule}: “${h.term}” @ ${h.field}`).join('<br>')} |`);
  }
  return lines.join('\n') + '\n';
}
