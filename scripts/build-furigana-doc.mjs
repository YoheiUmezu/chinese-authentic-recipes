#!/usr/bin/env node
// docs/furigana.md ← data/title-readings.json + the records' title_zh. Run after editing the table: node scripts/build-furigana-doc.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../pipeline/lib/paths.mjs';

const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'title-readings.json'), 'utf8'));
const zhOf = new Map();
const where = new Map();
for (const dir of ['collected', 'source']) {
  for (const f of fs.readdirSync(path.join(ROOT, 'data', dir)).filter((x) => x.endsWith('.json') && !x.startsWith('99-'))) {
    for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, 'data', dir, f), 'utf8'))) {
      zhOf.set(r.slug, r.title_zh);
      where.set(r.slug, dir === 'source' ? 'サンプル' : r.zh_lang === 'zh-Hant' ? '収集（繁体）' : '収集（簡体）');
    }
  }
}
const esc = (s) => String(s).replace(/\|/g, '\\|');
const E = table.filter((g) => g.basis === 'established');
const P = table.filter((g) => g.basis === 'phonetic');
const nSlugs = table.reduce((a, g) => a + g.slugs.length, 0);
const L = [
  '# 料理名の読み（title_kana）一覧',
  '',
  `全 ${nSlugs} 皿（${table.length} 料理）。このファイルは \`node scripts/build-furigana-doc.mjs\` で \`data/title-readings.json\` から生成します（読みの変更は表を直し、\`node scripts/apply-titles.mjs\` でレコードへ反映）。`,
  '',
  '## 方針',
  '',
  '- 表示名 `title_ja` は **「カタカナ読み（日本語の説明）」**（イタリア版と同じ形）。読みだけを `title_kana` に持つ。原語名 `title_zh` は下に原文のまま（`lang` 付き）で表示。ルビ・ピンイン・ローマ字は画面に出さない。',
  '- 読みは、日本で定着した呼び名があればそれ（マーボードウフ・ホイコーロー・タンタンメン・トンポーロー・ルーローハン・ペキンダック・ジャージャーメン 等）。無ければ**普通話の発音**をカタカナにした「発音表記」。広東料理でも、日本語資料で広東語読みの定着が確認できたもの（腸粉＝チョンファン）以外は普通話で表記。',
  '- 同じ料理の版違い（大陸／台湾／香港／ウィキ）は同じ読み・同じ説明。版は版タグで区別する。',
  '- 説明は漢字名の繰り返しではなく、料理の中身（食材・調理法・土地）が分かる短い日本語。',
  '- 検証（`validate`）: `title_kana` の欠損、カタカナ以外（長音「ー」・中黒「・」は可）、`title_ja` が `title_kana（…）` でないものはエラー。',
  '- 取りこぼし防止: 未記入の `extract` 下書きは `title_kana: ""` を持つため、そのまま `data/collected` に入れても validate が止める。',
  '- `data/source/99-excluded-samples.json`（正統派フィルタの検査用。アプリに載らない）は対象外。',
  '',
  '## 根拠の区分',
  '',
  `- **定着**（${E.length} 料理）: 日本語の記事・料理書・辞書で同じカタカナ表記を確認できた、または指定された呼び名。根拠欄に出典ドメインを記載。確認は WebSearch（${'2026-12-23'}）。`,
  `- **発音**（${P.length} 料理）: 日本語での定着表記を確認できなかったため、普通話の発音（ピンインを一字ずつ確認）をカタカナにしたもの。**定着名ではなく発音表記**。`,
  '',
  '## 全皿一覧',
  '',
  '| slug | title_kana | title_zh | 区分 | 読みの根拠 |',
  '| --- | --- | --- | --- | --- |',
];
const rows = [];
for (const g of table) {
  const basis = g.basis === 'established' ? `定着${g.note ? `: ${g.note}` : ''}（${g.pinyin}）` : `発音（普通話）: ${g.pinyin}${g.note ? `。${g.note}` : ''}`;
  for (const s of g.slugs) rows.push({ s, line: `| \`${s}\` | ${g.kana} | ${esc(zhOf.get(s))} | ${where.get(s)} | ${esc(basis)} |`, k: g.kana });
}
rows.sort((a, b) => a.k.localeCompare(b.k, 'ja') || (a.s < b.s ? -1 : 1));
L.push(...rows.map((r) => r.line), '');
L.push('## 説明文（title_ja）', '', '| title_kana | 説明 |', '| --- | --- |', ...[...table].sort((a, b) => a.kana.localeCompare(b.kana, 'ja')).map((g) => `| ${g.kana} | ${esc(g.desc)} |`), '');
L.push('## 発音表記の料理（定着名を確認できなかったもの）', '', P.map((g) => `${g.kana}（${g.pinyin}）`).join('、'), '');
fs.writeFileSync(path.join(ROOT, 'docs', 'furigana.md'), L.join('\n'));
console.log(`docs/furigana.md: ${rows.length} slugs, ${table.length} dishes`);
