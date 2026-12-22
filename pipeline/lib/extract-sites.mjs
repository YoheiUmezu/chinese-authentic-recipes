// Per-site recipe extraction for collected raw HTML (used by `node pipeline/cli.mjs extract`).
// Order: schema.org JSON-LD Recipe → site selectors (mainland: 下厨房 xiachufang, 豆果 douguo, 美食天下 meishichina, 百度百科 baike;
// others: icook.tw, christinesrecipes, cook1cook, wikibooks, wikipedia/wikisource) → heading-based sections → generic.
// The result is a *digest for curators* (title, ingredient lines, step lines, intro, images). It never invents content and is not
// a data/collected record: translation, province, category and ingredient normalization are curation steps.
// Everything in raw/ is untrusted third-party text: it is only ever read as data here.
import * as cheerio from 'cheerio';
import { editionOfHost } from '../../web/src/edition.js';

const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const clean = (s) => String(s ?? '').replace(/[\s ]+/g, ' ').trim();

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
    if (typeof i === 'string') out.push(...i.split(/\n+/).map(clean));
    else if (i?.itemListElement) out.push(...flattenInstructions(i.itemListElement));
    else if (i?.text) out.push(clean(i.text));
    else if (i?.name) out.push(clean(i.name));
  }
  return out.filter(Boolean);
}

const imgUrl = (i) => (typeof i === 'string' ? i : i?.url);

function fromJsonLd($) {
  let node = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (node) return;
    try { node = findRecipeNode(JSON.parse($(el).contents().text())); } catch { /* ignore broken blocks */ }
  });
  if (!node) return null;
  const ingredients = asArray(node.recipeIngredient).map(clean).filter(Boolean);
  const steps = flattenInstructions(node.recipeInstructions);
  if (!ingredients.length || !steps.length) return null;
  return { title: clean(node.name), description: clean(node.description), ingredients, steps, notes: [], images: asArray(node.image).map(imgUrl).filter(Boolean) };
}

function icook($) {
  const ingredients = [];
  $('.recipe-details-ingredients .ingredients-groups, .recipe-details-ingredients').first().find('.ingredient, .ingredient-groups-title, .group-name').each((_, e) => {
    const el = $(e);
    if (el.is('.ingredient')) {
      const n = clean(el.find('.ingredient-name').text()); const u = clean(el.find('.ingredient-unit').text());
      if (n) ingredients.push(u ? `${n} ${u}` : n);
    } else ingredients.push(`【${clean(el.text())}】`);
  });
  // group headings (＜調味料＞) are plain text nodes in some layouts: collect them separately
  const groups = $('.ingredient-groups-title, .group-name, .ingredients-groups .group-title').map((_, e) => clean($(e).text())).get();
  const steps = $('.recipe-step-description-content').map((_, e) => clean($(e).text())).get().filter(Boolean);
  const notes = clean($('.recipe-details-tips, .recipe-tips, [class*="tips"]').first().text());
  return {
    title: clean($('h1.title, h1').first().text()) || clean($('meta[property="og:title"]').attr('content')),
    description: clean($('.description, .recipe-details-header .description').first().text()) || clean($('meta[name="description"]').attr('content')),
    ingredients, groups, steps, notes: notes ? [notes] : [], images: [$('meta[property="og:image"]').attr('content')].filter(Boolean),
  };
}

/** Line-oriented section split for prose pages: "材料:" / "做法:" style headings (also "所需材料[編輯]"). */
const ING_LINE = /^(?:所需)?(?:材料|食材|配料|原料|用料|主料)\s*(?:\[[^\]]*\])?\s*[:：]?$/;
const STEP_LINE = /^(?:做法|作法|步[骤驟]|製作|制作|烹[饪飪]方法)\s*(?:\[[^\]]*\])?\s*[:：]?$/;
const NOTE_LINE = /^(?:溫馨提示|温馨提示|小提示|小貼士|小贴士|Notes?)\s*[:：]?$/;
const END_LINE = /^(?:Share|取自|分類|分类|此網站上所有內容|Related Posts)/;
export function textSections(lines) {
  const out = { ingredients: [], steps: [], notes: [] };
  let mode = null;
  for (const raw of lines) {
    const t = clean(raw);
    if (!t) continue;
    if (ING_LINE.test(t)) { mode = 'ingredients'; continue; }
    if (STEP_LINE.test(t)) { mode = 'steps'; continue; }
    if (NOTE_LINE.test(t)) { mode = 'notes'; continue; }
    if (END_LINE.test(t)) { mode = null; continue; }
    if (mode) out[mode].push(t);
  }
  return out;
}

function christines($) {
  const body = $('.post-body, .entry-content, article').first();
  body.find('script, style').remove();
  const s = textSections(body.text().split(/\n+/));
  return { title: clean($('h1.post-title, h1').first().text()), description: clean($('meta[name="description"]').attr('content')), ingredients: s.ingredients, steps: s.steps, notes: s.notes, images: [$('meta[property="og:image"]').attr('content')].filter(Boolean) };
}

/** Section-based extraction for prose pages (wikibooks recipes, blogs): headings like 材料/食材/配料 and 做法/步骤/作法/製作. */
const ING_H = /^(?:所需)?(?:材料|食材|配料|原料|用料|主料|主要食材|食材清单|用料清单|ingredients?)[:：]?$/i;
const STEP_H = /^(?:做法|作法|步骤|步驟|製作|制作|制作方法|制作步骤|烹饪方法|烹飪方法|烹饪步骤|做法步骤|详细做法|directions?|method|instructions?)[:：]?$/i;
function sections($, root, selector = 'h1, h2, h3, h4, p, li, dd, dt, tr') {
  const out = { ingredients: [], steps: [], other: [] };
  let mode = 'other';
  root.find(selector).each((_, e) => {
    const el = $(e);
    if (el.parents('li, tr, dd, p').length && !el.is('li')) return;
    const t = clean(el.text());
    if (!t) return;
    if (el.is('h1, h2, h3, h4')) {
      const h = t.replace(/\[[^\]]*\]/g, '').replace(/编辑|編輯/g, '').trim();
      mode = ING_H.test(h) ? 'ingredients' : STEP_H.test(h) ? 'steps' : 'other';
      return;
    }
    if (el.is('tr')) { if (mode === 'ingredients') out.ingredients.push(clean(el.find('td, th').map((__, c) => clean($(c).text())).get().join(' '))); return; }
    if (el.is('li') && el.find('ul, ol').length) return;
    out[mode].push(t);
  });
  return out;
}

function wiki($) {
  const root = $('#mw-content-text .mw-parser-output, #mw-content-text, .mw-parser-output').first();
  root.find('.reference, sup.reference, .mw-editsection, style, script, table.navbox, .toc, #toc').remove();
  let s = sections($, root);
  if (!s.ingredients.length || !s.steps.length) { // wikibooks pages often use plain-paragraph headings
    const t = textSections(root.text().split(/\n+/));
    s = { ...s, ingredients: s.ingredients.length ? s.ingredients : t.ingredients, steps: s.steps.length ? s.steps : t.steps };
  }
  return {
    title: clean($('#firstHeading, h1').first().text()).replace(/^(?:食[谱譜]\/)/, ''),
    description: s.other.slice(0, 3).join(' '),
    ingredients: s.ingredients, steps: s.steps, notes: [], images: $('meta[property="og:image"]').attr('content') ? [$('meta[property="og:image"]').attr('content')] : [],
    other: s.other,
  };
}

function cook1cook($) {
  const ingredients = $('[class*="ingredient" i] li, [class*="ingredient" i] tr, [class*="material" i] li').map((_, e) => clean($(e).text())).get().filter(Boolean);
  const steps = $('[class*="step" i] [class*="desc" i], [class*="step" i] p, [class*="step" i] li').map((_, e) => clean($(e).text())).get().filter(Boolean);
  return { title: clean($('h1').first().text()), description: clean($('meta[name="description"]').attr('content')), ingredients, steps, notes: [], images: [$('meta[property="og:image"]').attr('content')].filter(Boolean) };
}

const og = ($) => [$('meta[property="og:image"]').attr('content')].filter(Boolean);
const metaDesc = ($) => clean($('meta[name="description"]').attr('content')) || clean($('meta[property="og:description"]').attr('content'));
const texts = ($, sel) => $(sel).map((_, e) => clean($(e).text())).get().filter(Boolean);
const firstText = ($, sel) => clean($(sel).first().text());

// ---- mainland sites (大陸版). Selectors follow each site's documented page layout; every one has a generic fallback in sections()/textSections(). ----

/** 下厨房 xiachufang.com: `.ings` table (td.name / td.unit), `.steps li .text`, `.tip`. Section headings may also be present. */
function xiachufang($) {
  const ingredients = [];
  $('.ings tr, .ings li').each((_, e) => {
    const el = $(e);
    const n = clean(el.find('.name').text()) || clean(el.find('td').first().text());
    const u = clean(el.find('.unit').text()) || (el.find('td').length > 1 ? clean(el.find('td').last().text()) : '');
    if (n) ingredients.push(u ? `${n} ${u}` : n);
  });
  const steps = texts($, '.steps li .text, .steps li p.text, .steps li p');
  const tip = firstText($, '.tip, .recipe-tip');
  return { title: firstText($, 'h1.page-title, h1'), description: firstText($, '.desc, .recipe-desc') || metaDesc($), ingredients, steps, notes: tip ? [tip] : [], images: og($) };
}

/** 豆果美食 douguo.com: `.retew`/`.recipe-material` ingredient rows (name + amount cells), `.step .stepcont`/`.stepcont`. */
function douguo($) {
  const ingredients = [];
  $('[class*="material" i] tr, [class*="retew" i] tr, [class*="material" i] li').each((_, e) => {
    const cells = $(e).find('td, span').map((__, c) => clean($(c).text())).get().filter(Boolean);
    const line = cells.length ? [...new Set(cells)].join(' ') : clean($(e).text());
    if (line) ingredients.push(line);
  });
  const steps = texts($, '.step .stepcont, .stepcont, [class*="step" i] [class*="cont" i]');
  const tip = firstText($, '[class*="tip" i]');
  return { title: firstText($, 'h1, .recipe-title') || clean($('meta[property="og:title"]').attr('content')), description: firstText($, '.recipe-desc, .intro') || metaDesc($), ingredients, steps, notes: tip ? [tip] : [], images: og($) };
}

/** 美食天下 meishichina.com: `.recipeCategory_sub_R li` (b = name, span.category_s2 = amount), `.recipeStep li .recipeStep_word`, `.recipeTip`. */
function meishichina($) {
  const ingredients = [];
  $('.recipeCategory_sub_R li, .recipe_ingredients li').each((_, e) => {
    const el = $(e);
    const n = clean(el.find('b, .name').first().text());
    const u = clean(el.find('.category_s2, .unit').first().text());
    if (n) ingredients.push(u ? `${n} ${u}` : n); else { const t = clean(el.text()); if (t) ingredients.push(t); }
  });
  const steps = $('.recipeStep li').map((_, e) => clean($(e).find('.recipeStep_word').text()) || clean($(e).text())).get().filter(Boolean);
  const tip = firstText($, '.recipeTip, .recipe_tip');
  return { title: firstText($, '#recipe_title, .recipe_De_title, h1'), description: firstText($, '#block_txt1, .recipeDe_intro') || metaDesc($), ingredients, steps, notes: tip ? [tip] : [], images: og($) };
}

/** 百度百科 baike.baidu.com: prose entry. Summary + sections whose heading is 原料/用料/食材 … and 做法/制作方法/烹饪方法 …. */
function baike($) {
  const root = $('[class*="contentWrapper" i], .main-content, #content, .body-wrapper, body').first();
  root.find('script, style, sup, [class*="editLemma" i], [class*="reference" i], .anchor-list').remove();
  // Baidu wraps headings as <div class="para-title"><h2>…</h2></div> (older) or <h2 class*="title"> (newer): sections() reads h1–h4, textSections() reads plain lines.
  let s = sections($, root, 'h1, h2, h3, h4, .para, li, tr'); // Baidu body text lives in div.para
  if (!s.ingredients.length || !s.steps.length) {
    const t = textSections(root.text().split(/\n+/));
    s = { ...s, ingredients: s.ingredients.length ? s.ingredients : t.ingredients, steps: s.steps.length ? s.steps : t.steps };
  }
  const summary = firstText($, '.lemma-summary, [class*="lemmaSummary" i], [class*="summary" i]');
  return { title: firstText($, 'h1'), description: summary || metaDesc($), ingredients: s.ingredients, steps: s.steps, notes: [], images: og($), other: s.other };
}

const SITE_EXTRACTORS = [
  [/(^|\.)xiachufang\.com$/, 'xiachufang', xiachufang],
  [/(^|\.)douguo\.com$/, 'douguo', douguo],
  [/(^|\.)meishichina\.com$/, 'meishichina', meishichina],
  [/(^|\.)baike\.baidu\.com$/, 'baike', baike],
];

export function extractPage(html, { url = '' } = {}) {
  const $ = cheerio.load(html);
  const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  const ld = fromJsonLd($);
  let r = ld ? { ...ld, method: 'jsonld' } : null;
  if (!r) {
    const site = SITE_EXTRACTORS.find(([re]) => re.test(host));
    if (site) {
      r = { ...site[2]($), method: site[1] };
      if (!(r.ingredients ?? []).length || !(r.steps ?? []).length) { // layout changed or prose page: fill the gaps from heading-based sections
        const root = $('main, article, #content, .content, body').first();
        root.find('script, style').remove();
        const s = sections($, root);
        r = { ...r, ingredients: r.ingredients?.length ? r.ingredients : s.ingredients, steps: r.steps?.length ? r.steps : s.steps, method: `${site[1]}+sections` };
      }
    } else if (host.endsWith('icook.tw')) r = { ...icook($), method: 'icook' };
    else if (host.includes('christinesrecipes')) r = { ...christines($), method: 'christines' };
    else if (host.includes('cook1cook')) r = { ...cook1cook($), method: 'cook1cook' };
    else if (/wikibooks|wikipedia|wikisource/.test(host)) r = { ...wiki($), method: 'wiki' };
    else r = { title: clean($('h1').first().text()), description: clean($('meta[name="description"]').attr('content')), ingredients: [], steps: [], notes: [], images: [], method: 'generic' };
  }
  // if a selector found nothing, fall back to the page's own visible text so the curator never loses content
  r.ingredients = (r.ingredients ?? []).map(clean).filter(Boolean);
  r.steps = (r.steps ?? []).map(clean).filter(Boolean);
  r.edition = editionOfHost(host); // hint for the curator (null = host not in the edition table → set "edition" by hand)
  return r;
}
