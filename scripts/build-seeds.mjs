#!/usr/bin/env node
// Builds collector/seeds.txt and docs/seed-status.md from docs/_work/checked.json (output of scripts/check-seeds.mjs).
//  - blocked (403/429/bot wall/robots/timeout/soft-404/dead)  → commented out, recorded with reason
//  - valid but a shortcut/"簡易" version                       → commented out (正統派フィルタ)
//  - valid but not a recipe page (news, travel, English/Japanese) → commented out
//  - valid recipe / reference pages                            → active seeds
// No page bodies are involved anywhere: the checker only used HTTP status, redirect target, size and robots.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checked = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/_work/checked.json'), 'utf8'));

const RECIPE_HOSTS = /(^|\.)(icook\.tw|food\.ltn\.com\.tw|zh\.wikibooks\.org|zh\.wikipedia\.org|zh\.wikisource\.org|christinesrecipes\.com|cook1cook\.com|umami\.recipes|ihchina\.cn|visitbeijing\.com\.cn)$/;
const SHORTCUT = /快手|懶人|懒人|簡易|简易|簡單|简单|零失敗|零失败|微波|空氣炸|空气炸|減脂|减脂|低卡|改良|速成/;
const REGION_OVERRIDE = [ // dish keyword → macro region (the search agents' first guess is sometimes off)
  [/宮保|宫保|過橋|过桥|蘭州|兰州|泡饃|泡馍|肉夾|肉夹|涼皮|凉皮|擔擔|担担|麻婆|回鍋|回锅|魚香|鱼香|水煮牛|毛血旺|口水雞|口水鸡|夫妻肺|蒜泥白|重慶|重庆|大盤雞|大盘鸡|酸菜魚|酸菜鱼/, 'west'],
  [/三杯|佛跳|獅子頭|狮子头|東坡|东坡|蚵仔|滷肉|卤肉|牛肉麵|牛肉面|隨園|随园|西湖|熱乾|热干|老上海|紅燒肉|红烧肉/, 'east'],
  [/文昌|剁椒|毛氏|黃牛|黄牛|潮汕|客家|梅菜|白切|白斬|叉燒|叉烧|燒鵝|烧鹅|煲仔|腸粉|肠粉|豉油|鹽焗|盐焗|釀豆腐|酿豆腐|咕嚕|咕噜|艇仔/, 'south'],
  [/炸醬|炸酱|烤鴨|烤鸭|刀削|煎餅|煎饼|鍋包|锅包|地三鮮|地三鲜|酸菜白肉|燉蘑菇|炖蘑菇|蔥燒海參|葱烧海参|手抓肉|烩面|燴麵/, 'north'],
];
const regionOf = (c) => (REGION_OVERRIDE.find(([re]) => re.test(c.dish_zh))?.[1]) ?? c.macro_region;

function classify(c) {
  if (c.verdict === 'blocked') return { status: 'blocked', reason: c.reason };
  const text = `${c.dish_zh} ${decodeURIComponent(c.url)}`;
  if (SHORTCUT.test(text)) return { status: 'filtered', reason: '正統派フィルタ該当（簡易/快手/改良 等のタイトル・URL）' };
  const host = new URL(c.url).hostname;
  if (!RECIPE_HOSTS.test(host)) return { status: 'non-recipe', reason: 'レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等）' };
  return { status: 'valid', reason: c.reason };
}

const MACROS = { north: '北部', south: '南部', west: '西部', east: '東部' };
const rows = checked.map((c) => ({ ...c, macro_region: regionOf(c), ...classify(c) }));
rows.sort((a, b) => Object.keys(MACROS).indexOf(a.macro_region) - Object.keys(MACROS).indexOf(b.macro_region) || a.dish_zh.localeCompare(b.dish_zh, 'zh') || a.url.localeCompare(b.url));

// ---------- seeds.txt ----------
const out = [`# =============================================================================
# seeds.txt — one-off collection seeds (CANDIDATE URLs only; nothing has been collected)
#
# Format
#   - one URL per line; blank lines and lines starting with "#" are ignored
#   - "#! source=… tier=…" sets metadata for the URLs that follow it
# Provenance
#   - Candidates came from WebSearch results (no URL was guessed or constructed).
#   - Each URL was checked once with curl for HTTP status / redirect target / robots.txt ONLY (bodies discarded).
#   - Blocked or unsuitable candidates are kept as comments ("# [blocked] …") and listed in docs/seed-status.md.
#   - Only traditional preparations; no 快手/懒人/简易/减脂/微波炉/空气炸锅 variants.
#   - The checks ran from the operator's normal network, NOT through the US VPN. Mainland-China hosts may behave
#     differently (slower, blocked) from a US exit; see docs/seed-status.md.
#   - Collect once; re-runs skip URLs already present in raw/manifest.json.
#   - Regenerate with: node scripts/check-seeds.mjs && node scripts/build-seeds.mjs
# =============================================================================
`];
for (const [k, label] of Object.entries(MACROS)) {
  const list = rows.filter((r) => r.macro_region === k);
  out.push(`\n# ===== ${label} (${k}) — active ${list.filter((r) => r.status === 'valid').length} / commented out ${list.filter((r) => r.status !== 'valid').length} =====`);
  let last = '';
  for (const r of list.filter((x) => x.status === 'valid')) {
    const meta = `#! source=${r.site} tier=${r.tier}`;
    if (meta !== last) { out.push(meta); last = meta; }
    out.push(`# ${r.dish_zh}${r.lang === 'zh-Hant' ? '（繁体）' : '（簡体）'}`);
    out.push(r.url);
  }
  out.push('# --- commented out (see docs/seed-status.md) ---');
  for (const r of list.filter((x) => x.status !== 'valid')) out.push(`# [${r.status}${r.http_status ? ' ' + r.http_status : ''}] ${r.dish_zh} ${r.url}`);
}
fs.writeFileSync(path.join(ROOT, 'collector/seeds.txt'), out.join('\n') + '\n');

// ---------- seed-status.md ----------
const count = (k, s) => rows.filter((r) => r.macro_region === k && r.status === s).length;
const md = [`# シード状況（候補 URL の存在確認結果）

- 確認日: 2026-12-23
- 方法: WebSearch で得た URL を \`scripts/check-seeds.mjs\` が **curl で HTTP ステータス・転送先・サイズ・robots.txt だけ**確認（本文は保存せず破棄、ブラウザ・VPN は不使用、同一ホスト 2 秒間隔）。
- **確認はこの Mac の通常回線から**行いました。米国 VPN 出口経由ではありません。**中国本土のサイト（meishichina / xiachufang / douguo / xinshipu / sohu 等）は米国出口から不安定、または別の判定になる可能性**があります（本土サイトは国外 IP にボット対策・地域制限を掛けることがあります）。実収集時は \`COLLECT_LIMIT=3\` の試行で再確認してください。
- 台湾（icook.tw・food.ltn.com.tw）・Wikipedia/Wikibooks/Wikisource・香港系は、今回の確認では応答が安定していました。
- ステータス: **valid** = 採用（seeds.txt で有効）/ **blocked** = 403・429・ボット検証・robots 禁止・タイムアウト・消滅・ソフト404 の疑い（コメントアウト）/ **filtered** = 到達可だが簡易版等で正統派フィルタ該当（コメントアウト）/ **non-recipe** = 到達可だがレシピ本文ではない（コメントアウト）。

## 地域別件数

| 地域 | 有効（採用） | ブロック | 正統派フィルタ該当 | 非レシピ | 候補合計 |
| --- | ---: | ---: | ---: | ---: | ---: |
`];
for (const [k, label] of Object.entries(MACROS)) md.push(`| ${label} (${k}) | ${count(k, 'valid')} | ${count(k, 'blocked')} | ${count(k, 'filtered')} | ${count(k, 'non-recipe')} | ${rows.filter((r) => r.macro_region === k).length} |\n`);
md.push(`| **合計** | ${rows.filter((r) => r.status === 'valid').length} | ${rows.filter((r) => r.status === 'blocked').length} | ${rows.filter((r) => r.status === 'filtered').length} | ${rows.filter((r) => r.status === 'non-recipe').length} | ${rows.length} |\n`);
const hostStat = {};
for (const r of rows) { const h = new URL(r.url).hostname; (hostStat[h] ??= { valid: 0, other: 0 })[r.status === 'valid' ? 'valid' : 'other']++; }
md.push('\n## ホスト別の傾向\n\n| ホスト | 採用 | 非採用 | 主な理由 |\n| --- | ---: | ---: | --- |\n');
for (const [h, s] of Object.entries(hostStat).sort()) {
  const reasons = [...new Set(rows.filter((r) => new URL(r.url).hostname === h && r.status !== 'valid').map((r) => r.reason.replace(/\s*\(.*$/, '').slice(0, 46)))].slice(0, 2).join(' / ');
  md.push(`| ${h} | ${s.valid} | ${s.other} | ${reasons} |\n`);
}
for (const [k, label] of Object.entries(MACROS)) {
  md.push(`\n## ${label} (${k})\n\n| 料理 | URL | ステータス | 理由 |\n| --- | --- | --- | --- |\n`);
  for (const r of rows.filter((x) => x.macro_region === k)) md.push(`| ${r.dish_zh} | ${decodeURIComponent(r.url).replace(/\|/g, '%7C')} | ${r.status}${r.http_status ? ` (${r.http_status})` : ''} | ${r.reason.replace(/\|/g, '/')} |\n`);
}
fs.writeFileSync(path.join(ROOT, 'docs/seed-status.md'), md.join(''));
for (const k of Object.keys(MACROS)) console.log(`${k}: valid=${count(k, 'valid')} blocked=${count(k, 'blocked')} filtered=${count(k, 'filtered')} non-recipe=${count(k, 'non-recipe')}`);
