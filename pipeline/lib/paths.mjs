import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const defaults = {
  dictionary: path.join(ROOT, 'data', 'ingredients.dictionary.json'),
  categories: path.join(ROOT, 'data', 'categories.json'),
  regions: path.join(ROOT, 'data', 'regions.json'), // 省→4大地域 / 地方料理: single source of truth
  // Sample dataset lives in data/source. After the live collection, curated records go to data/collected and the pipeline is run with `--source data/collected`.
  source: path.join(ROOT, 'data', 'source'),
  extracted: path.join(ROOT, 'data', 'extracted'),
  raw: path.join(ROOT, 'raw'),
  db: path.join(ROOT, 'build', 'recipes.sqlite'),
  buildDir: path.join(ROOT, 'build'),
  outData: path.join(ROOT, 'web', 'public', 'data'),
};
