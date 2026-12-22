// FR-03: ingredient normalization engine.
// Maps free-form Chinese (Simplified / Traditional / pinyin) / Japanese / English ingredient strings onto canonical keys.
import fs from 'node:fs';
import { fold, stripNoise } from '../../web/src/fold.js';

export { fold as foldKey, stripNoise };

export function loadDictionary(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Build the resolver. Returns { resolve(raw) -> canonical|null, index, collisions }.
 * Claimed keys per entry: canonical, label_ja, label_zh, label_zh_hant, pinyin and every alias (all folded:
 * Traditional→Simplified, tone marks and spaces removed, hiragana→katakana).
 * collisions: keys claimed by two different canonicals (a dictionary bug).
 */
export function buildResolver(dictionary) {
  const index = new Map();
  const collisions = [];
  const claim = (key, canonical, source) => {
    if (!key) return;
    const prev = index.get(key);
    if (prev && prev !== canonical) collisions.push({ key, a: prev, b: canonical, source });
    else index.set(key, canonical);
  };
  for (const canonical of Object.keys(dictionary).sort()) {
    const e = dictionary[canonical];
    claim(fold(canonical), canonical, 'canonical');
    claim(fold(e.label_ja), canonical, 'label_ja');
    claim(fold(stripNoise(e.label_ja)), canonical, 'label_ja');
    claim(fold(e.label_zh), canonical, 'label_zh');
    claim(fold(e.label_zh_hant), canonical, 'label_zh_hant');
    claim(fold(e.pinyin), canonical, 'pinyin');
    for (const a of e.aliases ?? []) claim(fold(a), canonical, 'alias');
  }
  function resolve(raw) {
    if (raw == null) return null;
    const direct = fold(raw);
    if (index.has(direct)) return index.get(direct);
    const cleaned = fold(stripNoise(raw));
    return index.get(cleaned) ?? null;
  }
  return { resolve, index, collisions };
}
