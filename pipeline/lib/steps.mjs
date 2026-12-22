// Bilingual step handling (FR-03): every step is a { ja, zh } pair — Japanese translation + the ORIGINAL Chinese line
// (Simplified for mainland sources, Traditional for Hong Kong / Taiwan sources). Notes/alternatives live ONLY in notes_alt.
import { fold } from '../../web/src/fold.js';

const NOTE_LEAK_JA = /代用|代替|アレンジ|※|substitut|in alternativa|variante|お好みで.*(?:代わり|置き換え)|でも可|でもよい|でも良い/;
const NOTE_LEAK_ZH = /代替|替代|替换|换成|※|也可用|亦可用|可用[^，。]{0,8}代|或者用|或用/;

/** Normalize one step pair: NFC + trim. Idempotent. */
export function formatSteps(steps) {
  return (steps ?? []).map((s) => ({
    ja: String(s?.ja ?? '').normalize('NFC').trim(),
    zh: String(s?.zh ?? '').normalize('NFC').trim(),
  }));
}

/** True when a step pair looks like it carries substitution/alternative commentary. */
export function leaksAlternative(step) {
  return NOTE_LEAK_JA.test(step.ja ?? '') || NOTE_LEAK_ZH.test(fold(step.zh ?? '')) || NOTE_LEAK_ZH.test(step.zh ?? '');
}
