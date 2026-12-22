// Generates the PWA icons (web/public/icons/*) from SVG with sharp. Re-run: node scripts/make-icons.mjs
// World: 線装本の菜譜 — xuan-paper ground, one vermilion 「菜」seal (double frame, slightly tilted), ink double rule.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web/public/icons');
const PAPER = '#e9ebe4', PAPER_HI = '#f5f6f1', INK = '#1b1c1a', SEAL = '#b4321f';
const FONT = "'Songti SC','STSong','Noto Serif CJK SC','Noto Serif SC','Source Han Serif SC','SimSun',serif";

/** Seal centred in a 512 box; `s` = side length. */
function seal(s, tilt = -3) {
  const x = (512 - s) / 2, r = s * 0.06, g1 = s * 0.055, g2 = s * 0.085;
  return `<g transform="rotate(${tilt} 256 256)">
    <rect x="${x}" y="${x}" width="${s}" height="${s}" rx="${r}" fill="${SEAL}"/>
    <rect x="${x + g1}" y="${x + g1}" width="${s - 2 * g1}" height="${s - 2 * g1}" rx="${r * 0.6}" fill="none" stroke="${PAPER}" stroke-opacity=".55" stroke-width="${s * 0.014}"/>
    <rect x="${x + g2}" y="${x + g2}" width="${s - 2 * g2}" height="${s - 2 * g2}" rx="${r * 0.4}" fill="none" stroke="${PAPER}" stroke-opacity=".3" stroke-width="${s * 0.008}"/>
    <text x="256" y="${256 + s * 0.22}" font-family="${FONT}" font-weight="700" font-size="${s * 0.64}" text-anchor="middle" fill="${PAPER}">菜</text>
  </g>`;
}
const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${inner}</svg>`;
// any / apple: paper ground, ink double rule (like the masthead), big seal
const anySvg = wrap(`<rect width="512" height="512" fill="${PAPER}"/>
  <rect x="26" y="26" width="460" height="460" fill="none" stroke="${INK}" stroke-width="6"/>
  <rect x="40" y="40" width="432" height="432" fill="none" stroke="${INK}" stroke-width="2"/>
  <rect x="62" y="62" width="388" height="388" fill="${PAPER_HI}" opacity=".6"/>${seal(250)}`);
// maskable: full-bleed ground, seal kept well inside the central 80% safe zone
const maskSvg = wrap(`<rect width="512" height="512" fill="${PAPER}"/>${seal(236)}`);
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="5" fill="${SEAL}"/><rect x="8" y="8" width="48" height="48" rx="3" fill="none" stroke="${PAPER}" stroke-opacity=".5" stroke-width="1.2"/><text x="32" y="46" font-family="${FONT}" font-weight="700" font-size="38" text-anchor="middle" fill="${PAPER}">菜</text></svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(OUT, file));
fs.mkdirSync(OUT, { recursive: true });
await Promise.all([
  png(anySvg, 192, 'icon-192.png'), png(anySvg, 512, 'icon-512.png'),
  png(maskSvg, 192, 'maskable-192.png'), png(maskSvg, 512, 'maskable-512.png'),
  png(anySvg, 180, 'apple-touch-icon.png'),
  png(faviconSvg, 32, 'favicon-32.png'),
]);
fs.writeFileSync(path.join(OUT, 'favicon.svg'), faviconSvg);
console.log('icons written to', OUT);
