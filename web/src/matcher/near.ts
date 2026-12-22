import { aliasKey, type AdditiveIndex } from '../data/index';
import { WORDS } from '../data/words';

/**
 * A name that is close to one we know, for text that nothing matched exactly ("lecthin" and "lecithin").
 * It is only a question to ask. Nothing may be flagged or explained from it until the person says yes,
 * which puts the right name in the label text. Codes never get one: 211 and 221 are both real.
 */
export interface Suggestion {
  /** The name to offer. */
  name: string;
  /** Its additive code, when it has one. */
  code: string | null;
}

interface Known extends Suggestion {
  key: string;
}

/** Shorter names are one letter away from too many ordinary words. */
const MIN_LENGTH = 6;
/** Letters a text reader mixes up cost half as much as any other change. */
const LOOKALIKE = ['il1t', 'gq9', 'o0c', 'uv', 'nh', 'ce', 'sz5', 'b8'];
const alike = (a: string, b: string) => LOOKALIKE.some((g) => g.includes(a) && g.includes(b));

/** How far apart two words may be: longer words allow more. */
const allowed = (length: number) => (length >= 14 ? 2.5 : length >= 9 ? 2 : 1);

/** Edit distance, giving up once it passes `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = a[i - 1] === b[j - 1] ? 0 : alike(a[i - 1], b[j - 1]) ? 0.5 : 1;
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + swap);
    }
    if (Math.min(...next) > max) return Infinity;
    row = next;
  }
  return row[b.length] <= max ? row[b.length] : Infinity;
}

const cache = new WeakMap<AdditiveIndex, Known[]>();
function known(index: AdditiveIndex): Known[] {
  let list = cache.get(index);
  if (!list) {
    list = [...index.written].map(([name, a]) => ({ name, code: a.code, key: aliasKey(name) }));
    // The first plain spelling of each explained word: "maltodextrin", not its whole pattern.
    for (const w of WORDS) {
      const name = w.term.replace(/\s*\(.*$/, '');
      list.push({ name, code: null, key: aliasKey(name) });
    }
    list = list.filter((k) => k.key.length >= MIN_LENGTH);
    cache.set(index, list);
  }
  return list;
}

/** The one closest name, or `null` when nothing is close or two different things are equally close. */
export function suggest(written: string, index: AdditiveIndex): Suggestion | null {
  const key = aliasKey(written.trim());
  // "Vitamin A" is one letter from vitamin C and is not a misprint of it.
  if (key.length < MIN_LENGTH || /\d{3}|^vitamin/.test(key)) return null;
  const max = allowed(key.length);
  let best: Known | null = null;
  let score = Infinity;
  let tied = false;
  for (const k of known(index)) {
    const d = distance(key, k.key, Math.min(max, score));
    if (d === 0) return null;
    if (d === Infinity) continue;
    if (d < score) {
      best = k;
      score = d;
      tied = false;
    } else if (best && (k.code ?? k.name) !== (best.code ?? best.name)) tied = true;
  }
  return best && !tied ? { name: best.name, code: best.code } : null;
}
