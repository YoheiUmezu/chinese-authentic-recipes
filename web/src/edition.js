// 出典の「版」(edition): which tradition of recipe-writing a source belongs to. Shared by the pipeline (derivation + validation) and the web UI.
// Rules, in order of authority:
//   1. an explicit `edition` on the source record (needed for hosts not in the table; checked against the host table when it knows the host);
//   2. collected data: the host table below;
//   3. sample data only: source_area (a sample's URL is a pointer, not the origin of its content).
// A record whose edition cannot be decided is NOT guessed: validation reports EDITION_MISSING.
// Multi-region wikis (Wikibooks etc.) are their own edition: the /zh-cn/ /zh-tw/ /zh-hk/ in their URLs are script-conversion
// variants of one shared page, not evidence that a mainland / Taiwanese / Hong Kong author wrote it.

export const EDITIONS = {
  mainland: { label_ja: '大陸版', label_zh: '大陆版', note_ja: '中国本土の出典（簡体字）', area: 'mainland' },
  taiwan: { label_ja: '台湾版', label_zh: '台灣版', note_ja: '台湾の出典（繁体字）', area: 'taiwan' },
  hongkong: { label_ja: '香港版', label_zh: '香港版', note_ja: '香港の出典（繁体字）', area: 'hongkong' },
  wiki: { label_ja: '多地域編集', label_zh: '多地域编辑', note_ja: 'Wikibooks など、地域を問わず編集される出典（地域は特定できない）', area: null },
};
export const EDITION_ORDER = ['mainland', 'taiwan', 'hongkong', 'wiki'];

const HOST_RULES = [
  ['wiki', /(^|\.)wiki(books|pedia|source|media)\.org$/],
  ['taiwan', /\.tw$/],
  ['hongkong', /\.hk$|(^|\.)cook1cook\.com$|(^|\.)christinesrecipes\.com$/],
  ['mainland', /\.cn$|(^|\.)(xiachufang|douguo|meishichina|meishij)\.com$|(^|\.)baike\.baidu\.com$/],
];

export function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

/** Edition implied by the source host, or null when the host is not in the table. */
export function editionOfHost(host) {
  const h = String(host ?? '').toLowerCase();
  for (const [edition, re] of HOST_RULES) if (re.test(h)) return edition;
  return null;
}

/** Edition for a source record (see header). Returns null when undecidable. */
export function deriveEdition(rec) {
  if (rec.edition != null) return rec.edition;
  if (rec.data_status === 'sample') return rec.source_area ?? null;
  return editionOfHost(hostOf(rec.source_url));
}
