import { flagAdditive, type Flag } from '../analysis/flags';
import type { Profile } from '../analysis/profile';
import { ingredientItems, type IngredientItem } from '../claims/ingredients';
import { isEverydayFood } from '../data/foods';
import type { AdditiveIndex } from '../data/index';
import type { Additive } from '../data/types';
import { findWords, type IngredientWord } from '../data/words';
import { findAdditives, type MatchResult } from '../matcher/matcher';
import { additionKey, type Addition } from '../state/additions';

interface Base {
  key: string;
  /** The words on the label. */
  printed: string;
  /** What it is part of, such as "Seasoning". `null` at the top of the list. */
  group: string | null;
  /** Printed share by weight. */
  percent: number | null;
}
/** One line of the ingredient list, with what we can say about it. */
export type Entry =
  | (Base & { kind: 'additive'; additive: Additive; flag: Flag })
  | (Base & { kind: 'word'; word: IngredientWord })
  /** Explained by a note the person wrote. */
  | (Base & { kind: 'yours'; addition: Addition })
  /** An everyday food. We know the word and have nothing to add. */
  | (Base & { kind: 'food' })
  /** Not in our data. Always shown, never hidden. */
  | (Base & { kind: 'unknown' });

export type EntryOf<K extends Entry['kind']> = Extract<Entry, { kind: K }>;

export interface Explained {
  /** In label order. */
  entries: Entry[];
  /** Matches with positions in the text, for highlighting. */
  matches: MatchResult;
}

// "503(ii)", "INS 471 & 322", "ii": a code or a piece of one.
const CODE_PART = String.raw`(?:(?:ins|e)(?:\s*no\.?)?[\s.\-\u2013]*)?[\d?]{3,4}\s?[a-z]?|i{1,3}|iv|v`;
const ONLY_CODES = new RegExp(String.raw`^(?:${CODE_PART})(?:\s*(?:&|and|,|/)\s*(?:${CODE_PART}))*$`, 'i');
// The job an additive does, or a word that only introduces what comes after it. Not an ingredient.
const ONLY_ROLE = new RegExp(
  `^(?:(?:and|&|or|added|permitted|contains?|class|ins|as|of|the|vegetable|origin|natural|nature|identical|artificial|synthetic|food|colou?rs?|colou?ring|flavou?rs?|flavou?rings?|substances?|agents?|regulators?|acidity|acidulants?|anti-?\\s?caking|anti-?\\s?foaming|antioxidants?|bulking|emulsifiers?|emulsifying(?:\\s+salts?)?|firming|enhancers?|flour|treatment|foaming|gelling|glazing|humectants?|improvers?|leavening|preservatives?|raising|sequest(?:e)?rants?|stabili[sz]ers?|sweeteners?|thickeners?|thickening|dough|conditioners?)[\\s,&:.\\-]*)+$`,
  'i',
);
// Statements that get printed or scanned with the list.
const NOT_INGREDIENT = /^(?:no|zero|without)\s|%\s*$|\b\d+(?:\.\d+)?\s*(?:mg|g|kcal|ml)\b/i;

const isCodes = (i: IngredientItem) => ONLY_CODES.test(i.name) && i.inside.every(isCodes);

/**
 * Turns label text into one line per ingredient, each with what we know about it. Everything the results show
 * about ingredients comes from here, so an ingredient cannot be flagged in one place and missing in another.
 */
export function explain(text: string, index: AdditiveIndex, profile: Profile, additions: Addition[]): Explained {
  const matches = findAdditives(text, index);
  const mine = new Map(additions.map((a) => [additionKey(a.name), a]));
  const entries: Entry[] = [];
  const seen = new Set<string>();
  const add = (id: string, make: (key: string) => Entry) => {
    if (seen.has(id)) return;
    seen.add(id);
    entries.push(make(id));
  };
  const addAdditive = (additive: Additive, base: Omit<Base, 'key'>) =>
    add(additive.code, (key) => ({ ...base, key, kind: 'additive', additive, flag: flagAdditive(additive, profile) }));

  const leaf = (item: IngredientItem, group: string | null) => {
    const base = { printed: item.name, group, percent: item.percent };
    const yours = mine.get(additionKey(item.name));
    const found = findAdditives(item.full, index);
    const words = findWords(item.full);
    // Two of our own explanations can cover the same words ("caramel colour (150d)"). Both are true, so both stay.
    for (const m of found.additives) addAdditive(m, base);
    for (const { word } of words) add(`word-${word.id}`, (key) => ({ ...base, key, kind: 'word', word }));

    // What is left of the name once the explained parts are taken out: "Clove and karawan extract".
    const used = [...found.matches, ...words];
    let rest = item.full;
    for (const m of [...used].sort((a, b) => b.start - a.start)) {
      rest = `${rest.slice(0, m.start)}\uE000${rest.slice(m.end)}`;
    }
    const nameLeft = used.length ? rest.replace(/[([{][^)\]}]*[)\]}]?/g, ' ') : item.name;
    for (const piece of nameLeft.split(/\s+and\s+|\s*[&/,]\s*|\uE000/i)) {
      const name = piece.replace(/\s+/g, ' ').replace(/^[^\p{L}?]+|[^\p{L}\p{N})?]+$/gu, '');
      if (!/\p{L}{2}|\?/u.test(name) || ONLY_ROLE.test(name) || ONLY_CODES.test(name) || NOT_INGREDIENT.test(name))
        continue;
      const note = mine.get(additionKey(name)) ?? yours;
      const id = additionKey(name);
      if (note) add(`mine-${id}`, (key) => ({ ...base, printed: name, key, kind: 'yours', addition: note }));
      // "Vegetable oil (palm oil)" is one oil, already named.
      else if (used.length && item.inside.length === 1 && /\b(?:oils?|fats?)$/i.test(name)) continue;
      else if (isEverydayFood(name)) add(`food-${id}`, (key) => ({ ...base, printed: name, key, kind: 'food' }));
      // Bits around an explained name ("refined" palm oil) are not items of their own.
      else if (!used.length || /\s+and\s+|&/i.test(nameLeft)) {
        add(`unknown-${id}`, (key) => ({ ...base, printed: name, key, kind: 'unknown' }));
      }
    }
  };

  const walk = (items: IngredientItem[], group: string | null) => {
    for (const item of items) {
      const nested = item.inside.length > 1 && !item.inside.every(isCodes);
      if (!nested) {
        const [only] = item.inside;
        leaf(item, group ?? item.section);
        // "Emulsifier (lecthin)": the words in the bracket were not covered above, so they get their own line.
        if (only && !isCodes(only) && !findAdditives(only.full, index).matches.length && !findWords(only.full).length) {
          walk(item.inside, ONLY_ROLE.test(item.name) ? (group ?? item.section) : item.name);
        }
        continue;
      }
      // A bare number inside keeps its meaning only beside its heading: "Colours (150d, curcumin)".
      const inHeading = findAdditives(item.full, index);
      const within = ONLY_ROLE.test(item.name) ? (group ?? item.section) : item.name;
      walk(item.inside, within);
      for (const m of inHeading.additives) {
        addAdditive(m, { printed: item.name, group: group ?? item.section, percent: null });
      }
    }
  };
  walk(ingredientItems(text), null);

  // Whatever the whole text shows is listed even when the line splitting missed it.
  for (const m of matches.matches) {
    addAdditive(m.additive, { printed: m.text, group: null, percent: null });
  }
  for (const code of matches.unknownCodes) {
    add(`unknown-${code}`, (key) => ({ key, printed: code, group: null, percent: null, kind: 'unknown' }));
  }
  return { entries, matches };
}

export const entriesOf = <K extends Entry['kind']>(entries: Entry[], kind: K) =>
  entries.filter((e): e is EntryOf<K> => e.kind === kind);
