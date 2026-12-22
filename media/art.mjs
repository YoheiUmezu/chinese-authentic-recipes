// Non-photographic placeholder art for 中華料理辞典: authored SVG rendered by sharp (WebP).
// World: a thread-bound recipe book — ink on xuan paper, one vermilion seal. NOT photographs.
// Real photos from raw/images replace these when supplied (see media/generate.mjs --originals).
// Fonts are system fonts (Songti SC / Songti TC); the look therefore depends on the machine that renders them.
export const PALETTE = {
  paper: '#f1ede3', paperDeep: '#e4ddcc', ink: '#1d1d1b', inkSoft: '#55524a', seal: '#b4321f',
  indigo: '#2f5d73', pine: '#3d6b52', ochre: '#8a5a2f',
};
const SERIF = { 'zh-Hans': "'Songti SC', 'STSong', 'Noto Serif CJK SC', serif", 'zh-Hant': "'Songti TC', 'PMingLiU', 'Noto Serif CJK TC', serif" };
const font = (lang) => SERIF[lang] ?? SERIF['zh-Hans'];

export const MACRO_TONE = { north: PALETTE.indigo, south: PALETTE.pine, west: PALETTE.seal, east: PALETTE.ochre };
export const MACRO_GLYPH = { north: '北', south: '南', west: '西', east: '東' };
// glyph shown in the seal of category fallbacks
export const CATEGORY_GLYPH = {
  meat: '肉', poultry: '禽', seafood: '鮮', 'egg-tofu': '豆', vegetable: '蔬', aromatic: '香', spice: '料', sauce: '醬', oil: '油', grain: '穀', preserved: '漬', sweet: '糖', stock: '湯',
  liangcai: '涼', recai: '熱', tang: '湯', zhushi: '飯', xiaochi: '點', recipe: '菜',
};
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const seal = (x, y, size, glyph, lang, color = PALETTE.seal) => `<g transform="translate(${x} ${y}) rotate(-3 ${size / 2} ${size / 2})">
<rect width="${size}" height="${size}" rx="${size * 0.06}" fill="${color}"/>
<rect x="${size * 0.07}" y="${size * 0.07}" width="${size * 0.86}" height="${size * 0.86}" rx="${size * 0.04}" fill="none" stroke="${PALETTE.paper}" stroke-opacity=".55" stroke-width="${Math.max(1, size * 0.025)}"/>
<text x="${size / 2}" y="${size * 0.7}" text-anchor="middle" font-family="${font(lang)}" font-weight="700" font-size="${size * 0.58}" fill="${PALETTE.paper}">${esc(glyph)}</text></g>`;

// ink-wash enso arc (open circle), the only decorative motif
const enso = (cx, cy, r, color, op = 0.18, w = 10) => `<path d="M ${cx + r * 0.94} ${cy - r * 0.34} A ${r} ${r} 0 1 1 ${cx + r * 0.7} ${cy - r * 0.72}" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;

function chunk(str, n) { const a = [...str]; const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

/** 720×540 recipe placeholder: ink title set vertically, red seal with the cuisine character. */
export function recipeSvg({ title_zh, zh_lang, macro_region, cuisineGlyph }, w = 720, h = 540) {
  const tone = MACRO_TONE[macro_region] ?? PALETTE.ink;
  const plain = title_zh.replace(/[（(].*?[）)]/g, '');
  const cols = chunk(plain, [...plain].length > 6 ? Math.ceil([...plain].length / 2) : 6);
  const fs = cols.length > 1 ? 56 : 64;
  const gap = fs * 1.12;
  const text = cols.map((col, ci) => {
    const x = cols.length > 1 ? w * 0.7 - ci * fs * 1.4 : w * 0.62;
    return col.map((ch, i) => `<text x="${x}" y="${96 + fs + i * gap}" text-anchor="middle" font-family="${font(zh_lang)}" font-weight="700" font-size="${fs}" fill="${PALETTE.ink}">${esc(ch)}</text>`).join('');
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="${PALETTE.paper}"/>
<rect x="22" y="22" width="${w - 44}" height="${h - 44}" fill="none" stroke="${PALETTE.ink}" stroke-width="2.4"/>
<rect x="31" y="31" width="${w - 62}" height="${h - 62}" fill="none" stroke="${PALETTE.ink}" stroke-opacity=".45" stroke-width="1"/>
${enso(w * 0.27, h * 0.5, 120, tone, 0.2, 18)}
${text}
${seal(w * 0.12, h - 160, 84, cuisineGlyph ?? MACRO_GLYPH[macro_region] ?? '菜', zh_lang, PALETTE.seal)}
<text x="${w * 0.12 + 42}" y="${h - 56}" text-anchor="middle" font-family="${font('zh-Hans')}" font-size="20" letter-spacing="6" fill="${tone}">${esc(MACRO_GLYPH[macro_region] ?? '')}</text>
</svg>`;
}

/** 192×192 ingredient thumbnail: label in ink, pinyin beneath, small category seal. */
export function ingredientSvg({ label_zh, label_ja, pinyin, category }, size = 192) {
  const plainLabel = label_zh.replace(/[（(].*?[）)]/g, '');
  const lines = chunk(plainLabel, [...plainLabel].length > 4 ? Math.ceil([...plainLabel].length / 2) : 4).slice(0, 2).map((a) => a.join(''));
  const perLine = Math.max(...lines.map((l) => [...l].length));
  const fs = { 1: 72, 2: 64, 3: 54, 4: 38 }[perLine] ?? 38;
  const y0 = 92 - (lines.length - 1) * fs * 0.52 + fs * 0.34;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${PALETTE.paper}"/>
<rect x="7" y="7" width="${size - 14}" height="${size - 14}" fill="none" stroke="${PALETTE.ink}" stroke-opacity=".5" stroke-width="1.4"/>
${lines.map((l, i) => `<text x="${size / 2}" y="${y0 + i * fs * 1.08}" text-anchor="middle" font-family="${font('zh-Hans')}" font-weight="700" font-size="${fs}" fill="${PALETTE.ink}">${esc(l)}</text>`).join('')}
<text x="${size / 2}" y="${size - 26}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="14" fill="${PALETTE.inkSoft}">${esc(pinyin)}</text>
${seal(size - 40, 16, 24, CATEGORY_GLYPH[category] ?? '料', 'zh-Hans')}
</svg>`;
}

/** Category fallback (ingredient category, recipe course, or the generic recipe card). */
export function fallbackSvg({ key, label, kind }, w, h) {
  const big = kind !== 'ingredient';
  const glyph = CATEGORY_GLYPH[key] ?? '菜';
  const sz = Math.min(w, h) * (big ? 0.3 : 0.42);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="${PALETTE.paperDeep}"/>
<rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="none" stroke="${PALETTE.ink}" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="2 6"/>
${enso(w / 2, h / 2 - (big ? 14 : 8), sz * 0.95, PALETTE.ink, 0.12, big ? 14 : 8)}
${seal(w / 2 - sz / 2, h / 2 - sz / 2 - (big ? 14 : 8), sz, glyph, 'zh-Hans')}
<text x="${w / 2}" y="${h - (big ? 48 : 18)}" text-anchor="middle" font-family="${font('zh-Hans')}" font-weight="600" font-size="${big ? 28 : 15}" letter-spacing="${big ? 5 : 2}" fill="${PALETTE.ink}">${esc(label)}</text>
</svg>`;
}
