#!/usr/bin/env node
// Curation helper: merge data/ingredients.dictionary.json with curator additions (docs/_work/dict-*.json) into one dictionary.
//   node scripts/merge-dict.mjs --out /tmp/dict.json        write the merged dictionary to a scratch file (for `--dictionary`)
//   node scripts/merge-dict.mjs --write                      overwrite data/ingredients.dictionary.json (final merge)
// An addition is either a NEW canonical entry (full object) or, for an existing canonical, { "aliases_add": [...] }.
// Conflicts (same new canonical defined twice with different content, or a new canonical shadowing a base one) are reported and exit 1.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values: o } = parseArgs({ options: { out: { type: 'string' }, write: { type: 'boolean', default: false }, work: { type: 'string', default: path.join(ROOT, 'docs', '_work') } } });
const baseFile = path.join(ROOT, 'data', 'ingredients.dictionary.json');
const base = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
const merged = structuredClone(base);
const problems = [];
const files = fs.existsSync(o.work) ? fs.readdirSync(o.work).filter((f) => /^dict-.*\.json$/.test(f)).sort() : [];
const addedBy = {};
for (const f of files) {
  const add = JSON.parse(fs.readFileSync(path.join(o.work, f), 'utf8'));
  for (const [canonical, e] of Object.entries(add)) {
    if (canonical.startsWith('_')) continue;
    if (merged[canonical]) {
      if (Object.keys(e).every((k) => k === 'aliases_add')) {
        merged[canonical].aliases = [...new Set([...(merged[canonical].aliases ?? []), ...(e.aliases_add ?? [])])];
      } else if (Object.entries(e).every(([k, v]) => (k === 'aliases' ? v.every((a) => merged[canonical].aliases?.includes(a)) : JSON.stringify(merged[canonical][k]) === JSON.stringify(v)))) { /* already merged into the base dictionary: idempotent */
      } else if (addedBy[canonical] && JSON.stringify(addedBy[canonical].entry) === JSON.stringify(e)) { /* identical re-definition: fine */ }
      else problems.push(`${f}: canonical "${canonical}" already exists (${addedBy[canonical]?.file ?? 'base dictionary'}); use { "aliases_add": [...] } to extend it`);
    } else {
      if (Object.keys(e).every((k) => k === 'aliases_add')) { problems.push(`${f}: aliases_add for unknown canonical "${canonical}"`); continue; }
      merged[canonical] = e;
      addedBy[canonical] = { file: f, entry: e };
    }
  }
}
const sorted = Object.fromEntries(Object.keys(merged).sort().map((k) => [k, merged[k]]));
const text = '{\n' + Object.entries(sorted).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
if (o.out) fs.writeFileSync(o.out, text);
if (o.write && !problems.length) fs.writeFileSync(baseFile, text);
console.log(`merge-dict: base=${Object.keys(base).length} + ${Object.keys(addedBy).length} new canonical(s) from ${files.length} file(s) → ${Object.keys(merged).length}${o.write && !problems.length ? ' (written to data/ingredients.dictionary.json)' : ''}`);
