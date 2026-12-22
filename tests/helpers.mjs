import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const tmp = (p = 'car-') => fs.mkdtempSync(path.join(os.tmpdir(), p));
export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
export const dict = () => readJson('data/ingredients.dictionary.json');
export const categories = () => readJson('data/categories.json');
export const regions = () => readJson('data/regions.json');
export function cli(args, env = {}) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'pipeline/cli.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
/** A minimal valid collected-style source record. */
export const goodRecord = (over = {}) => ({
  slug: 'test-dish', title_ja: 'テストリョウリ（検証用の料理）', title_kana: 'テストリョウリ', title_zh: '测试菜', zh_lang: 'zh-Hans', source_area: 'mainland', edition: 'mainland',
  province: 'sichuan', cuisine: 'sichuan', category: 'recai', source_tier: 'reference',
  source_url: 'https://example.com/recipe', source_name: 'Test', text_zh: '传统川菜。',
  ingredients: [{ name: '豆腐', required: true, amount_label: '1块' }, { name: '花椒', required: true, amount_label: '1小匙' }],
  steps: [{ ja: '豆腐を切る。', zh: '豆腐切块。' }, { ja: '炒める。', zh: '下锅翻炒。' }], notes_alt: [], ...over,
});
export function writeSource(dir, records) { fs.writeFileSync(path.join(dir, 'recs.json'), JSON.stringify(records)); }

let sampleBuild = null;
/** Build the committed SAMPLE dataset (data/source) into a temp dir, so tests never depend on gitignored web/public/data. → { work, data, media } */
export async function buildSample({ media = false } = {}) {
  if (!sampleBuild) {
    const work = tmp('sample-');
    const out = path.join(work, 'data');
    const r = cli(['all', '--quiet', '--source', path.join(ROOT, 'data/source'), '--db', path.join(work, 'db.sqlite'), '--out', out, '--build', path.join(work, 'build')]);
    if (r.code !== 0) throw new Error(`sample build failed: ${r.err}`);
    sampleBuild = { work, data: out, media: null };
  }
  if (media && !sampleBuild.media) {
    const { generateMedia } = await import('../media/generate.mjs');
    sampleBuild.media = path.join(sampleBuild.work, 'media');
    await generateMedia({ data: sampleBuild.data, out: sampleBuild.media, originals: path.join(sampleBuild.work, 'no-originals'), placeholders: true });
  }
  return sampleBuild;
}
export const readSample = async (name) => JSON.parse(fs.readFileSync(path.join((await buildSample()).data, name), 'utf8'));
export function pipelineArgs(dirs, extra = []) {
  return ['all', '--quiet', '--source', dirs.source, '--db', path.join(dirs.work, 'db.sqlite'), '--out', path.join(dirs.work, 'out'), '--build', path.join(dirs.work, 'build'), ...extra];
}
