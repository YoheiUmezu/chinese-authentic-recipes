// SQLite store (node:sqlite). Idempotent upsert; foreign keys declared and checked by validateDb.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS ingredients (
  canonical   TEXT PRIMARY KEY,
  label_ja    TEXT NOT NULL,
  label_zh    TEXT NOT NULL,
  label_zh_hant TEXT,
  pinyin      TEXT NOT NULL,
  category    TEXT NOT NULL,
  image_key   TEXT NOT NULL,
  aliases_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recipes (
  slug        TEXT PRIMARY KEY,
  title_ja    TEXT NOT NULL,
  title_kana  TEXT NOT NULL DEFAULT '',
  title_zh    TEXT NOT NULL,
  zh_lang     TEXT NOT NULL CHECK (zh_lang IN ('zh-Hans','zh-Hant')),
  source_area TEXT NOT NULL CHECK (source_area IN ('mainland','hongkong','taiwan')),
  edition     TEXT NOT NULL CHECK (edition IN ('mainland','taiwan','hongkong','wiki')),
  macro_region TEXT NOT NULL CHECK (macro_region IN ('north','south','west','east')),
  province    TEXT NOT NULL,
  cuisine     TEXT,
  category    TEXT NOT NULL,
  authenticity_score INTEGER NOT NULL CHECK (typeof(authenticity_score) = 'integer' AND authenticity_score BETWEEN 1 AND 5),
  data_status TEXT NOT NULL CHECK (data_status IN ('sample','collected')),
  source_url  TEXT,
  source_name TEXT NOT NULL,
  image_key   TEXT NOT NULL,
  steps_json  TEXT NOT NULL,
  notes_alt_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_slug TEXT NOT NULL REFERENCES recipes(slug) ON DELETE CASCADE,
  canonical   TEXT NOT NULL REFERENCES ingredients(canonical),
  position    INTEGER NOT NULL,
  required    INTEGER NOT NULL CHECK (required IN (0,1)),
  amount_label TEXT NOT NULL,
  PRIMARY KEY (recipe_slug, canonical)
);
CREATE TABLE IF NOT EXISTS raw_sources (
  slug        TEXT PRIMARY KEY,
  source_url  TEXT,
  source_name TEXT NOT NULL,
  score_computed INTEGER,
  score_parts TEXT
);
CREATE INDEX IF NOT EXISTS idx_ri_canonical ON recipe_ingredients(canonical);
CREATE INDEX IF NOT EXISTS idx_recipes_macro ON recipes(macro_region);
`;

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = OFF;');
  // The tables are a derived, fully re-synced store: an older file without the `edition` column is rebuilt rather than altered.
  const existing = db.prepare("PRAGMA table_info('recipes')").all();
  if (existing.length && !(existing.some((c) => c.name === 'edition') && existing.some((c) => c.name === 'title_kana'))) db.exec('DROP TABLE IF EXISTS recipe_ingredients; DROP TABLE IF EXISTS raw_sources; DROP TABLE IF EXISTS recipes;');
  db.exec(SCHEMA);
  return db;
}

/** Upsert dictionary + recipes in one transaction; prunes rows no longer in the input (full sync). */
export function upsertAll(db, { dictionary, recipes, metas = {} }) {
  const insIng = db.prepare(`INSERT INTO ingredients (canonical,label_ja,label_zh,label_zh_hant,pinyin,category,image_key,aliases_json) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(canonical) DO UPDATE SET label_ja=excluded.label_ja,label_zh=excluded.label_zh,label_zh_hant=excluded.label_zh_hant,pinyin=excluded.pinyin,category=excluded.category,image_key=excluded.image_key,aliases_json=excluded.aliases_json`);
  const cols = 'slug,title_ja,title_kana,title_zh,zh_lang,source_area,edition,macro_region,province,cuisine,category,authenticity_score,data_status,source_url,source_name,image_key,steps_json,notes_alt_json';
  const upd = cols.split(',').slice(1).map((c) => `${c}=excluded.${c}`).join(',');
  const insRec = db.prepare(`INSERT INTO recipes (${cols}) VALUES (${cols.split(',').map(() => '?').join(',')}) ON CONFLICT(slug) DO UPDATE SET ${upd}`);
  const delRI = db.prepare('DELETE FROM recipe_ingredients WHERE recipe_slug = ?');
  const insRI = db.prepare('INSERT INTO recipe_ingredients (recipe_slug,canonical,position,required,amount_label) VALUES (?,?,?,?,?)');
  const insRaw = db.prepare(`INSERT INTO raw_sources (slug,source_url,source_name,score_computed,score_parts) VALUES (?,?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET source_url=excluded.source_url,source_name=excluded.source_name,score_computed=excluded.score_computed,score_parts=excluded.score_parts`);
  db.exec('BEGIN');
  try {
    for (const [canonical, e] of Object.entries(dictionary)) {
      insIng.run(canonical, e.label_ja, e.label_zh, e.label_zh_hant ?? null, e.pinyin, e.category, e.image_key ?? `chinese/ingredients/${canonical}.webp`, JSON.stringify([...(e.aliases ?? [])]));
    }
    for (const r of recipes) {
      insRec.run(r.slug, r.title_ja, r.title_kana ?? '', r.title_zh, r.zh_lang, r.source_area, r.edition, r.macro_region, r.province, r.cuisine, r.category, r.authenticity_score, r.data_status, r.source_url, r.source_name, r.image_key, JSON.stringify(r.steps), JSON.stringify(r.notes_alt));
      delRI.run(r.slug);
      r.ingredients.forEach((i, idx) => insRI.run(r.slug, i.canonical, idx, i.required ? 1 : 0, i.amount_label));
      const m = metas[r.slug]?.[0];
      if (m) insRaw.run(r.slug, r.source_url, m.source_name, m.computed_score, JSON.stringify(m.score_parts));
    }
    const slugs = recipes.map((r) => r.slug);
    const canon = Object.keys(dictionary);
    const ph = (a) => a.map(() => '?').join(',') || "''";
    db.prepare(`DELETE FROM recipe_ingredients WHERE recipe_slug NOT IN (${ph(slugs)})`).run(...slugs);
    db.prepare(`DELETE FROM raw_sources WHERE slug NOT IN (${ph(slugs)})`).run(...slugs);
    db.prepare(`DELETE FROM recipes WHERE slug NOT IN (${ph(slugs)})`).run(...slugs);
    db.prepare(`DELETE FROM ingredients WHERE canonical NOT IN (${ph(canon)})`).run(...canon);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function counts(db) {
  const n = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
  return { recipes: n('recipes'), ingredients: n('ingredients'), recipe_ingredients: n('recipe_ingredients') };
}

/** Read the dataset back from SQLite (this is what gets exported, so export reflects the validated DB). */
export function readDataset(db) {
  const ingredients = {};
  for (const r of db.prepare('SELECT * FROM ingredients ORDER BY canonical').all()) {
    ingredients[r.canonical] = { label_ja: r.label_ja, label_zh: r.label_zh, ...(r.label_zh_hant ? { label_zh_hant: r.label_zh_hant } : {}), pinyin: r.pinyin, category: r.category, image_key: r.image_key, aliases: JSON.parse(r.aliases_json) };
  }
  const recipes = [];
  const ri = db.prepare('SELECT canonical, required, amount_label FROM recipe_ingredients WHERE recipe_slug = ? ORDER BY position');
  for (const r of db.prepare('SELECT * FROM recipes ORDER BY slug').all()) {
    recipes.push({
      slug: r.slug, title_ja: r.title_ja, title_kana: r.title_kana, title_zh: r.title_zh, zh_lang: r.zh_lang, source_area: r.source_area, edition: r.edition,
      macro_region: r.macro_region, province: r.province, cuisine: r.cuisine, category: r.category,
      authenticity_score: r.authenticity_score, data_status: r.data_status, source_url: r.source_url, source_name: r.source_name, image_key: r.image_key,
      ingredients: ri.all(r.slug).map((i) => ({ canonical: i.canonical, required: i.required === 1, amount_label: i.amount_label })),
      steps: JSON.parse(r.steps_json), notes_alt: JSON.parse(r.notes_alt_json),
    });
  }
  return { ingredients, recipes };
}
