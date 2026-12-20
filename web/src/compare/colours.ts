import { ingredientItems, type IngredientItem } from '../claims/ingredients';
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

// Words that say what kind of colour, not which: "Added Natural Colours", "Permitted Synthetic Food Colour".
const KIND_WORDS =
  /(?<![a-z])(?:contains?|added|natural|nature[\s-]+identical|artificial|permitted|synthetic|food|and|for|as|colou?r(?:s|ings?|\(s\))?)(?![a-z])/gi;
const onlyKindWords = (s: string) => s.replace(KIND_WORDS, '').replace(/[\s&,/-]+/g, '') === '';
const hasColourWord = (s: string) => s.search(COLOUR_WORD) !== -1;
// "Colour: Paprika Extract", where the reader drops the heading.
const HEADED = /(?<![a-z])colou?r(?:s|ings?|\(s\))?\s*:\s*([^,;.()[\]{}:]+)/gi;

/** Names the label itself gives to a colour, as printed: "Caramel Color", or "Caramel IV" in "Colour (Caramel IV)". */
function namedColours(text: string): string[] {
  const names: string[] = [];
  const walk = (items: IngredientItem[]) => {
    for (const item of items) {
      const inside = item.inside.map((i) => i.name);
      if (hasColourWord(item.name) && onlyKindWords(item.name)) {
        // A heading: what is in its brackets are the colours.
        names.push(...inside.filter((n) => !hasColourWord(n) || !onlyKindWords(n)));
        walk(item.inside.filter((i) => i.inside.length > 0));
        continue;
      }
      // "Caramel Color", but not a sentence such as "Colour may vary".
      if (item.place !== null && /(?<![a-z])colou?r(?:s|ings?)?\s*$/i.test(item.name)) names.push(item.name);
      // "Annatto (color)", "Turmeric (for colour)".
      else if (inside.length === 1 && hasColourWord(inside[0]) && onlyKindWords(inside[0])) names.push(item.name);
      walk(item.inside);
    }
  };
  walk(ingredientItems(text));
  for (const m of text.matchAll(HEADED)) names.push(m[1]);
  return [
    ...new Map(
      names
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => [n.toLowerCase(), n]),
    ).values(),
  ];
}

/**
 * The colours an ingredient list names. An additive counts when Indian packs or FDA's list call it a colour,
 * or when this label does. `named` holds colours the label names in words that match nothing in our data,
 * as printed: never give them a code. `unmatched` means the label mentions colour but names none, which must
 * not be shown as "none".
 */
export function coloursIn(
  text: string,
  index: AdditiveIndex,
): { found: NamedAdditive[]; named: string[]; unmatched: boolean } {
  const found = new Map<string, NamedAdditive>();
  const matches = findAdditives(text, index).matches;
  const names = namedColours(text);
  const inName = (m: string) => names.some((n) => n.toLowerCase().includes(m.toLowerCase()));
  for (const { additive: a, start, end } of matches) {
    const known = a.india?.jobs.includes('Colour') || US_COLOURS.some((c) => c.code === a.code);
    if (known || calledColour(text, start) || inName(text.slice(start, end))) {
      found.set(a.code, { code: a.code, name: a.name });
    }
  }
  const matched = matches.map((m) => text.slice(m.start, m.end).toLowerCase());
  const named = names.filter(
    (n) => !matched.some((m) => n.toLowerCase().includes(m)) && !/^[\d\s().a-z]{0,6}$/i.test(n),
  );
  return {
    found: [...found.values()],
    named,
    unmatched: found.size === 0 && named.length === 0 && hasColourWord(text),
  };
}
