#!/usr/bin/env node
// Builds docs/curation-report.md from the curators' per-group reports (docs/_work/report-*.json), docs/_work/pages.json
// and the curated records in data/collected. Every collected page must appear exactly once (used or skipped).
//   node scripts/build-curation-report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const pages = rd('docs/_work/pages.json');
const regions = rd('data/regions.json');
const categories = rd('data/categories.json');
const recipes = fs.readdirSync(path.join(ROOT, 'data/collected')).filter((f) => f.endsWith('.json')).sort().flatMap((f) => rd(`data/collected/${f}`));
const bySlug = new Map(recipes.map((r) => [r.slug, r]));
const byUrl = new Map(recipes.map((r) => [r.source_url, r]));

const entries = new Map();
const images = new Map();
for (const f of fs.readdirSync(path.join(ROOT, 'docs/_work')).filter((x) => /^report-.*\.json$/.test(x)).sort()) {
  const rep = rd(`docs/_work/${f}`);
  for (const p of rep.pages ?? []) {
    if (entries.has(p.n)) throw new Error(`page ${p.n} reported twice (${f})`);
    entries.set(p.n, p);
  }
  for (const i of rep.images ?? []) images.set(i.slug, i);
}
const problems = [];
for (const pg of pages) {
  const e = entries.get(pg.n);
  if (!e) { problems.push(`page ${pg.n} (${pg.url}) has no report entry`); continue; }
  if (e.status === 'used' && !byUrl.has(pg.url)) problems.push(`page ${pg.n} reported used but no record has source_url ${pg.url}`);
  if (e.status !== 'used' && byUrl.has(pg.url)) problems.push(`page ${pg.n} reported skipped but a record uses it`);
}
for (const r of recipes) if (!pages.some((p) => p.url === r.source_url)) problems.push(`record ${r.slug} has source_url outside the collected pages`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const esc = (s) => String(s ?? '').replace(/\|/g, '／').replace(/\n/g, ' ');
const macroOf = (r) => regions.provinces[r.province].macro_region;
const used = pages.filter((p) => entries.get(p.n).status === 'used');
const skipped = pages.length - used.length;
const L = [];
L.push('# 採録レポート（収集 115 ページの採否）', '');
L.push(`- 収集ページ（manifest status "ok"）: **${pages.length}**`);
L.push(`- 採用（料理として採録）: **${recipes.length}** 件 ／ 不採用: **${skipped}** ページ（重複・簡易版/代替版・器具調理版・非レシピ・材料または工程なし 等）`);
L.push('- 採録レコードは `data/collected/`（git 管理外・第三者サイト由来）。工程・材料はすべて各ページの記載に基づき、創作はしていません。工程は簡潔に要約し、代用・変更の提案は `notes_alt` に隔離しています。', '');
L.push('## 地域別の採録件数', '', '| 地域 | 件数 | 省・地方料理 |', '| --- | ---: | --- |');
for (const [k, m] of Object.entries(regions.macro_regions)) {
  const list = recipes.filter((r) => macroOf(r) === k);
  const by = {};
  for (const r of list) { const lab = regions.provinces[r.province].label_ja; by[lab] = (by[lab] ?? 0) + 1; }
  L.push(`| ${m.label_ja}（${k}） | ${list.length} | ${Object.entries(by).map(([a, n]) => `${a} ${n}`).join('、') || '—'} |`);
}
L.push(`| **合計** | **${recipes.length}** | |`, '');
L.push('### カテゴリ別', '', '| カテゴリ | 件数 |', '| --- | ---: |');
for (const [k, lab] of Object.entries(categories.recipe_categories)) L.push(`| ${lab} | ${recipes.filter((r) => r.category === k).length} |`);
L.push('');
L.push('## 採用した料理', '', '| 地域 | slug | 料理名 | 省 | カテゴリ | 伝統度 | 出典 |', '| --- | --- | --- | --- | --- | ---: | --- |');
for (const r of [...recipes].sort((a, b) => macroOf(a).localeCompare(macroOf(b)) || a.slug.localeCompare(b.slug))) {
  L.push(`| ${macroOf(r)} | ${r.slug} | ${esc(r.title_ja)}<br>${esc(r.title_zh)} | ${regions.provinces[r.province].label_ja} | ${categories.recipe_categories[r.category]} | ${r.authenticity_score} | [${esc(r.source_name)}](${r.source_url}) |`);
}
L.push('', '## 全 115 ページの採否', '', '| # | ページ | 判定 | slug / 理由 |', '| ---: | --- | --- | --- |');
for (const pg of pages) {
  const e = entries.get(pg.n);
  const ok = e.status === 'used';
  L.push(`| ${pg.n} | [${esc(e.title_zh || pg.id)}](${pg.url}) | ${ok ? '採用' : '不採用'} | ${ok ? `\`${e.slug}\` — ` : ''}${esc(e.reason)} |`);
}
L.push('', '## 画像（採用画像・透かし・人物の有無）', '', `- 元画像が完成品を写していた料理: **${[...images.values()].filter((i) => i.file).length}** / ${recipes.length}（残りはカテゴリ別フォールバック画像）`, '', '| slug | 使用した元画像 | 備考 |', '| --- | --- | --- |');
for (const r of [...recipes].sort((a, b) => a.slug.localeCompare(b.slug))) {
  const i = images.get(r.slug);
  L.push(`| ${r.slug} | ${i?.file ? `\`${i.file}\`` : '（なし→フォールバック）'} | ${esc(i?.note ?? '')} |`);
}
L.push('');
fs.writeFileSync(path.join(ROOT, 'docs/curation-report.md'), L.join('\n'));
console.log(`curation-report: ${recipes.length} used / ${skipped} skipped of ${pages.length} pages → docs/curation-report.md`);
