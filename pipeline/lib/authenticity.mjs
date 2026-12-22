// FR-02: authenticity filter + traditional-ness score (1..5) for Chinese recipes (Simplified and Traditional spellings).
import { fold } from '../../web/src/fold.js';

/**
 * Exclusion rules. Scope:
 *   'title' → title_ja / title_zh only          (weak words that can legitimately appear inside an intro: 简单, 代替, 冷凍 …)
 *   'meta'  → titles + intro text (text_ja/text_zh)  (unambiguous shortcut / light / substitute markers)
 *   'steps' → additionally the step lines (only unambiguous tool/appliance/light markers; these also apply to titles and intros)
 * notes_alt is intentionally NOT scanned: that is where substitutions legitimately live.
 * Patterns are written against FOLDED text (Traditional→Simplified, lowercase), so one spelling covers both scripts.
 * NOT matched on purpose: 清淡 (light-flavoured traditional dishes), a bare 素 (traditional vegetarian dishes such as 素烧鹅/素什锦),
 * 简单 in an intro sentence, 代替/改良 in a historical remark.
 */
export const EXCLUDE_RULES = [
  { id: 'kuaishou', re: /快手|懒人|速成|省时|零失败|新手友好|偷懒|省事|省力|零厨艺|厨房小白|小白也|新手也|新手必学|一学就会/, scope: 'meta', why: '時短・手抜き系 (快手/懒人/速成/省时/省事)' },
  { id: 'jianyi', re: /简易|简单|简化|简便|简版/, scope: 'title', why: '簡易版 (简易/简单/简化/简便 をタイトルに含む)' },
  { id: 'skip-step', re: /免炸|免揉|免烤|免蒸|免煮|免炒|免油炸|一锅出/, scope: 'title', why: '工程省略 (免炸/免揉/一锅出)' },
  { id: 'light-title', re: /少油|无油|零卡|0卡|控糖|轻脂|健康版|低gi/, scope: 'title', why: 'ライト系タイトル (少油/无油/零卡/控糖)。工程中の「少油」は対象外' },
  { id: 'convenience', re: /预制菜|半成品/, scope: 'meta', why: '調理済み・半加工品 (预制菜/半成品)' },
  { id: 'convenience-title', re: /速冻|速食|即食/, scope: 'title', why: '即席・冷凍 (速冻/速食/即食)' },
  { id: 'cheap-version', re: /平价版|低配版|简配版|山寨版|穷人版|阉割版|平民版/, scope: 'meta', why: '廉価・簡略版 (平价版/低配版/简配版)' },
  { id: 'viral', re: /网红|抖音|爆款|火爆全网/, scope: 'title', why: 'SNS 流行アレンジ (网红/抖音/爆款)' },
  { id: 'light', re: /减脂|减肥|低卡|低热量|低脂|低糖|低盐|无油版|少油版|少糖版|健身餐|轻食/, scope: 'steps', why: 'ライト・低カロリー版 (减脂/低卡/低脂)' },
  { id: 'appliance', re: /微波炉|空气炸锅|气炸锅|电压力锅|电炖锅|破壁机|蒸烤箱|电饼铛|电饭煲版|电饭锅版|烤箱版|懒人锅|一键/, scope: 'steps', why: '家電調理 (微波炉/空气炸锅/气炸锅/电压力锅)' },
  { id: 'substitute', re: /代替|替代|平替|代用|替身版/, scope: 'title', why: '代用品アレンジ (代替/替代/平替)' },
  { id: 'substitute-phrase', re: /代替版|替代版|平替版|代替品版/, scope: 'meta', why: '代用版 (代替版/替代版)' },
  { id: 'variant', re: /改良版|改良配方|改良做法|改良食谱|创新|融合菜|新派|新式|魔改|升级版|升级做法|重制版|fusion|vegan/, scope: 'meta', why: 'アレンジ・再解釈 (改良版/创新/融合)' },
  { id: 'veg-variant', re: /素食版|纯素版|全素版|素版|素食改良|素食化/, scope: 'meta', why: '素食版アレンジ' },
  { id: 'quick-minutes', re: /(?:^|[^0-9])(?:5|10|15|20|30|五|十|二十|三十)\s*分钟(?:搞定|快手|出锅|上桌|完成)?/, scope: 'title', why: '数分系の時短 (5/10 分钟)' },
  { id: 'ja-shortcut', re: /時短|レンチン|電子レンジ|レンジで|レンジ調理|アレンジ|ヘルシー|低カロリー|ずぼら|ズボラ|エアフライヤー|ノンフライヤー|インスタント|ワンパン|お手軽/, scope: 'steps', why: '日本語の時短・アレンジ表現' },
  { id: 'ja-weak', re: /簡単|かんたん|簡易|ライト|代用|冷凍|代替|レンジ/, scope: 'title', why: '日本語タイトルの簡単・ライト・代用' },
];

// fold() turns hiragana into katakana, so patterns containing hiragana must be compared in katakana too.
const toKata = (src) => src.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
for (const r of EXCLUDE_RULES) r.re = new RegExp(toKata(r.re.source), r.re.flags);

const FIELD_SCOPES = {
  title_ja: ['title', 'meta', 'steps'], title_zh: ['title', 'meta', 'steps'],
  text_ja: ['meta', 'steps'], text_zh: ['meta', 'steps'],
  'steps.ja': ['steps'], 'steps.zh': ['steps'],
};

/** Returns { excluded, hits:[{rule,why,term,field}] }. */
export function checkAuthenticity(record) {
  const hits = [];
  const values = {
    title_ja: record.title_ja, title_zh: record.title_zh, text_ja: record.text_ja, text_zh: record.text_zh,
    'steps.ja': (record.steps ?? []).map((x) => x.ja ?? '').join(' '),
    'steps.zh': (record.steps ?? []).map((x) => x.zh ?? '').join(' '),
  };
  for (const [field, scopes] of Object.entries(FIELD_SCOPES)) {
    const folded = fold(values[field] ?? '');
    if (!folded) continue;
    for (const r of EXCLUDE_RULES) {
      if (!scopes.includes(r.scope)) continue;
      const m = folded.match(r.re);
      if (m) hits.push({ rule: r.id, why: r.why, term: m[0].trim(), field });
    }
  }
  return { excluded: hits.length > 0, hits };
}

/**
 * Authenticity score heuristic (documented in README):
 *   base 1
 *   +1  province recognised (non-empty)
 *   +1  source tier is 'reference' (encyclopedia / 非遗 / heritage body / classical text)
 *   +1  tradition markers in the intro (传统/傳統/正宗/老字号/非遗/名菜/古法/经典/地道/随园食单/…)
 *   +1  ≤ 10 required ingredients (classic dishes are compact)
 *   -1  variant markers that survive the exclusion filter (现代/新做法/家常改/变种 …)
 *   +1  codified: reference tier and score ≥ 4 and (非遗|国家级|地理标志|老字号)
 * Clamped to 1..5. A curator may set `authenticity_score` explicitly; then that integer is used verbatim (validated 1..5)
 * and the heuristic result is kept alongside in raw_sources.
 */
export function computeAuthenticityScore(record) {
  let score = 1;
  const parts = [];
  if (record.province) { score += 1; parts.push('+1 province'); }
  const tier = record.source_tier ?? 'blog';
  if (tier === 'reference') { score += 1; parts.push('+1 reference-source'); } else parts.push(`+0 ${tier}-source`);
  const hay = fold([record.title_zh, record.text_zh, record.text_ja, record.source_name].join(' '));
  if (/传统|正宗|老字号|非遗|名菜|古法|经典|地道|随园食单|宫廷|百年|伝統|名菜|古式|老舗|無形文化/.test(hay)) { score += 1; parts.push('+1 tradition-markers'); }
  const required = (record.ingredients ?? []).filter((i) => i.required !== false).length;
  if (required > 0 && required <= 10) { score += 1; parts.push('+1 compact-ingredient-list'); }
  const penalty = /现代|新做法|变种|家常改|二次创作|现代人|現代風|変わり種/.exec(hay);
  if (penalty) { score -= 1; parts.push(`-1 variant-marker(${penalty[0]})`); }
  if (tier === 'reference' && score >= 4 && /非遗|国家级|地理标志|老字号|無形文化/.test(hay)) { score += 1; parts.push('+1 codified'); }
  score = Math.max(1, Math.min(5, score));
  return { score, parts };
}

export function finalScore(record) {
  const h = computeAuthenticityScore(record);
  if (record.authenticity_score !== undefined && record.authenticity_score !== null) {
    return { score: record.authenticity_score, computed: h.score, parts: h.parts, override: true };
  }
  return { score: h.score, computed: h.score, parts: h.parts, override: false };
}
