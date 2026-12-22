// Shared text folding (used by the pipeline resolver AND the browser search — one definition).
// NFKC → lowercase → strip accents/pinyin tone marks → hiragana→katakana → Traditional→Simplified (food-domain chars) → drop spaces/dots.

// Traditional → Simplified pairs for the characters that occur in food / place names. Pairs, so the length can be tested.
export const T2S_PAIRS = [
  '雞鸡', '豬猪', '鍋锅', '湯汤', '醬酱', '燒烧', '麵面', '魚鱼', '蔥葱', '薑姜', '鹽盐', '滷卤', '臘腊', '筍笋', '蝦虾', '鴨鸭', '鵝鹅',
  '絲丝', '條条', '鮮鲜', '醃腌', '蘿萝', '蔔卜', '馬马', '鈴铃', '蓮莲', '紅红', '綠绿', '黃黄', '粵粤', '鎮镇', '興兴', '紹绍', '鯉鲤',
  '燉炖', '飯饭', '餃饺', '餅饼', '饅馒', '頭头', '魷鱿', '爐炉', '蘇苏', '滬沪', '閩闽', '魯鲁', '東东', '華华', '揚扬', '灣湾', '國国',
  '點点', '澱淀', '麥麦', '檸柠', '蠔蚝', '葉叶', '腸肠', '層层', '後后', '乾干', '臺台', '髮发', '鬆松', '貝贝', '殼壳', '糧粮', '醋醋',
  '腦脑', '膠胶', '榨榨', '蕃番', '薯薯', '鳳凤', '蕎荞', '龍龙', '蟲虫', '塊块', '厚厚', '羅罗', '漢汉', '漿浆', '鮑鲍', '參参', '蛋蛋',
];
const T2S = new Map(T2S_PAIRS.map((p) => [p[0], p[1]]));

/** Characters that only occur in the Traditional (resp. Simplified) form — used to check lang="zh-Hant"/"zh-Hans" labels.
 *  Ambiguous pairs (乾/干, 麵/面, 後/后, 臺/台, 髮/发 …) are deliberately NOT listed. */
export const HANT_ONLY = '雞豬鍋湯醬燒魚蔥薑鹽滷臘筍蝦鴨鵝絲條鮮醃蘿蓮紅綠粵鎮興紹鯉燉飯餃餅饅頭魷爐蘇滬閩魯東華揚灣國點澱麥檸蠔葉腸層貝糧龍塊羅漢鮑';
export const HANS_ONLY = '鸡猪锅汤酱烧鱼葱姜盐卤腊笋虾鸭鹅丝条鲜腌萝莲红绿粤镇兴绍鲤炖饭饺饼馒头鱿炉苏沪闽鲁东华扬湾国点淀麦柠蚝叶肠层贝粮龙块罗汉鲍';

export function toSimplified(s) {
  let out = '';
  for (const ch of String(s ?? '')) out += T2S.get(ch) ?? ch;
  return out;
}

/** Which script is the text written in? 'hans' | 'hant' | 'mixed' | 'neutral'. */
export function scriptOf(text) {
  const t = String(text ?? '');
  const hant = [...t].some((c) => HANT_ONLY.includes(c));
  const hans = [...t].some((c) => HANS_ONLY.includes(c));
  return hant && hans ? 'mixed' : hant ? 'hant' : hans ? 'hans' : 'neutral';
}

/** Fold for matching (ingredient names, search input). */
export function fold(input) {
  let s = String(input ?? '').normalize('NFKC').toLowerCase();
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC'); // ā á ǎ à ü → a a a a u
  s = s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)); // hiragana → katakana
  s = toSimplified(s);
  s = s.replace(/[’'`´\-_・･·.、,]/g, '').replace(/[\s　]+/g, '');
  return s;
}

/** Remove parentheticals / quantity noise: "五花肉（500g）" → "五花肉". */
export function stripNoise(raw) {
  let s = String(raw ?? '').normalize('NFKC');
  s = s.replace(/[（(][^）)]*[）)]/g, ' ');
  s = s.replace(/[\d.,/]+\s?(g|kg|ml|l|個|本|枚|片|かけ|束|適量|克|斤|两|兩|个|根|只|隻)/gi, ' ');
  return s.replace(/\s+/g, ' ').trim();
}
