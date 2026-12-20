import type { AdditiveIndex } from '../data/index';
import { US_COLOURS } from '../data/usColours';
import { findAdditives } from '../matcher/matcher';
import type { NamedAdditive } from './types';

const COLOUR_WORD = /(?<![a-z])colou?r(?:s|ings?|\(s\))?(?![a-z])/gi;
// What may stand between "Colours" and a code that belongs to it: "Colours: 102, E110 & ".
const ONLY_CODES =
  /^\s*[:\u2013-]?\s*(?:(?:(?:ins|e)\s*-?\s*)?\d{3,4}[a-z]?(?:\s*\([ivx]+\))?\s*(?:[,;&/]|and\b)\s*)*$/i;

/** Whether the label itself calls what starts at `at` a colour: "Colour (133)", "Colours: 102, 133". */
function calledColour(text: string, at: number): boolean {
  for (const w of text.slice(0, at).matchAll(COLOUR_WORD)) {
    const between = text.slice(w.index + w[0].length, at);
    if (ONLY_CODES.test(between)) return true;
    const open = /^\s*[:\u2013-]?\s*[([{]/.exec(between);
    if (!open) continue;
    let depth = 1;
    for (const ch of between.slice(open[0].length)) {
      if ('([{'.includes(ch)) depth++;
      else if (')]}'.includes(ch) && --depth === 0) break;
    }
    if (depth > 0) return true;
  }
  return false;
}

/**
 * The colours an ingredient list names. An additive counts when Indian packs or FDA's list call it a colour,
 * or when this label does. `unmatched` means the label mentions colour but none could be matched, which must
 * not be shown as "none".
 */
export function coloursIn(text: string, index: AdditiveIndex): { found: NamedAdditive[]; unmatched: boolean } {
  const found = new Map<string, NamedAdditive>();
  for (const { additive: a, start } of findAdditives(text, index).matches) {
    const known = a.india?.jobs.includes('Colour') || US_COLOURS.some((c) => c.code === a.code);
    if (known || calledColour(text, start)) found.set(a.code, { code: a.code, name: a.name });
  }
  return { found: [...found.values()], unmatched: found.size === 0 && text.search(COLOUR_WORD) !== -1 };
}
