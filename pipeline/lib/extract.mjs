// Extraction step: raw HTML → draft source record. Prefers schema.org JSON-LD Recipe, falls back to generic DOM heuristics.
// Drafts have NO title_ja / title_kana / steps[].ja / province / category: they need translation + review (LLM / Claude Code) before entering data/collected.
import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import { scriptOf } from '../../web/src/fold.js';
import { editionOfHost, hostOf } from '../../web/src/edition.js';

const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function findRecipeNode(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) { for (const n of node) { const f = findRecipeNode(n); if (f) return f; } return null; }
  if (asArray(node['@type']).includes('Recipe')) return node;
  if (node['@graph']) return findRecipeNode(node['@graph']);
  return null;
}

function flattenInstructions(ins) {
  const out = [];
  for (const i of asArray(ins)) {
    if (typeof i === 'string') out.push(...i.split(/(?<=[。！？!?])\s*/).map(clean));
    else if (i?.itemListElement) out.push(...flattenInstructions(i.itemListElement));
    else if (i?.text) out.push(clean(i.text));
    else if (i?.name) out.push(clean(i.name));
  }
  return out.filter(Boolean);
}

const UNITS = '克|公克|g|kg|公斤|千克|毫升|ml|l|升|勺|大匙|小匙|汤匙|湯匙|茶匙|匙|杯|碗|个|個|颗|顆|根|条|條|片|块|塊|只|隻|瓣|粒|枝|把|束|包|斤|两|兩|cc';
const TRAIL = new RegExp(`\\s*((?:约|約)?\\d+(?:[./]\\d+)?(?:\\s*[-~～至]\\s*\\d+(?:[./]\\d+)?)?\\s*(?:${UNITS})(?:\\s*[（(][^）)]*[）)])?|适量|適量|少许|少許|若干|依個人喜好|按需)\\s*$`, 'i');
/** "五花肉 500克" / "五花肉500g" / "盐 适量" → { name, amount_label } */
export function splitIngredientLine(line) {
  const s = clean(line);
  const m = s.match(TRAIL);
  if (m && m.index > 0) return { name: clean(s.slice(0, m.index)), amount_label: clean(m[1]) };
  const lead = s.match(new RegExp(`^((?:约|約)?\\d+(?:[./]\\d+)?\\s*(?:${UNITS}))\\s*(.+)$`, 'i'));
  if (lead) return { name: clean(lead[2]), amount_label: clean(lead[1]) };
  return { name: s, amount_label: '適量' };
}

export function slugify(title) {
  return clean(title).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** hk/tw domains imply Traditional script; everything else is treated as mainland. The script check on the text wins when decisive. */
export function guessArea(url) {
  try {
    const h = new URL(url).hostname;
    if (/\.tw$/.test(h) || /icook\.tw$/.test(h)) return 'taiwan';
    if (/\.hk$/.test(h)) return 'hongkong';
  } catch { /* ignore */ }
  return 'mainland';
}

export function extractRecipeFromHtml(html, { url = '', source_name = '', source_tier = 'blog' } = {}) {
  const $ = cheerio.load(html);
  let recipeNode = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (recipeNode) return;
    try { recipeNode = findRecipeNode(JSON.parse($(el).contents().text())); } catch { /* ignore broken blocks */ }
  });
  let method = 'jsonld';
  let title, description, ingredientLines, steps;
  if (recipeNode) {
    title = clean(recipeNode.name);
    description = clean(recipeNode.description);
    ingredientLines = asArray(recipeNode.recipeIngredient).map(clean);
    steps = flattenInstructions(recipeNode.recipeInstructions);
  }
  if (!recipeNode || !title || !ingredientLines?.length) {
    method = 'fallback';
    title = title || clean($('h1').first().text()) || clean($('meta[property="og:title"]').attr('content')) || clean($('title').text());
    description = description || clean($('meta[name="description"]').attr('content')) || clean($('meta[property="og:description"]').attr('content'));
    const ingSel = '[class*="ingredient" i] li, [itemprop="recipeIngredient"], [class*="material" i] li, .recipe-ingredients li';
    ingredientLines = ingredientLines?.length ? ingredientLines : $(ingSel).map((_, e) => clean($(e).text())).get();
    const stepSel = '[class*="step" i] p, [class*="instruction" i] li, [itemprop="recipeInstructions"] li, [class*="method" i] li, .recipe-steps li';
    steps = steps?.length ? steps : $(stepSel).map((_, e) => clean($(e).text())).get();
  }
  const images = [];
  images.push(...asArray(recipeNode?.image).map((i) => (typeof i === 'string' ? i : i?.url)).filter(Boolean));
  const og = $('meta[property="og:image"]').attr('content');
  if (og) images.push(og);
  let area = guessArea(url);
  const script = scriptOf([title, ...steps].join(''));
  const zh_lang = script === 'hant' ? 'zh-Hant' : script === 'hans' ? 'zh-Hans' : area === 'mainland' ? 'zh-Hans' : 'zh-Hant';
  if (zh_lang === 'zh-Hant' && area === 'mainland') area = 'taiwan'; // best guess (HK vs TW is for the curator to confirm); validation requires Traditional text ⇒ hongkong/taiwan
  return {
    // Chinese titles have no ASCII slug: the draft gets a stable placeholder; the curator renames it to a pinyin kebab-case slug.
    slug: slugify(title) || `draft-${crypto.createHash('sha1').update(url || title).digest('hex').slice(0, 8)}`,
    title_zh: title,
    title_ja: '', // "カタカナ読み（日本語の説明）" — docs/furigana.md
    title_kana: '', // カタカナのみ（長音・中黒可）。空のまま data/collected に入れると validate が落とす
    zh_lang,
    source_area: area,
    edition: editionOfHost(hostOf(url)), // null for unknown hosts: the curator must set it (validation rejects an undecidable edition)
    province: '',
    cuisine: null,
    category: '',
    data_status: 'collected',
    source_url: url,
    source_name,
    source_tier,
    text_zh: description,
    text_ja: '',
    ingredients: ingredientLines.map((l) => ({ ...splitIngredientLine(l), required: true })),
    steps_zh: steps,
    steps: [],
    notes_alt: [],
    needs_review: true,
    extraction: method,
    image_urls: [...new Set(images)],
  };
}
