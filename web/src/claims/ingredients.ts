/**
 * Reads an ingredient list as what it is: items in order, some with their own list in brackets, sometimes in
 * sections ("Noodles: …. Tastemaker: …"). Claims and dates printed near the list are left out.
 */
export interface IngredientItem {
  /** The item without brackets, section heading or percentage. */
  name: string;
  /** Everything of the item, brackets included. */
  full: string;
  /** Printed share by weight of this item itself, never of something inside its brackets. */
  percent: number | null;
  /** Place in its list, from 1. `null` when the order says nothing, as in a sentence after the list. */
  place: number | null;
  /** Heading of the section it is in, such as "Tastemaker". */
  section: string | null;
  /** What is in its brackets. */
  inside: IngredientItem[];
  /** For an item in brackets: the words straight before the bracket, such as "Mango flavours". */
  of: string | null;
}

// Claims often get scanned with the list. They are not ingredients.
const CLAIM_PHRASES = [
  /(?:no|without|zero|0\s*%)\s+(?:added\s+)?sugars?(?![\s-]+(?:alcohol|substitute))(?:\s+added)?/gi,
  /sugars?\s+not\s+added|sugars?[\s-]*free|free\s+(?:from|of)\s+(?:added\s+)?sugars?/gi,
  /contains\s+naturally\s+occurring\s+sugars?/gi,
  // "Made with real fruit", but not the ingredient "real fruit pulp".
  /(?:(?:made|packed|loaded|filled|bursting)\s+)?(?:(?:with|from|contains)\s+)?(?:\d+\s*%\s+)?\breal\s+fruits?\b(?!\s+(?:pulp|juice|pur[eé]e|pieces?|chunks?|bits|powder|concentrate|extract|paste))/gi,
];
// Where a label has moved on from its ingredients.
const AFTER_LIST =
  /\b(?:best\s+before|use\s+by|expiry|mfg|manufactured|processed\s+in|packed\s+on|net\s+(?:wt|weight|qty|quantity|contents)|nutrition(?:al)?\s+(?:information|facts)|store\s+in|storage|allergen|allergy|may\s+contain|fssai)\b/i;
const CLASS_HEADING =
  /agent|regulator|colou?r|emulsifier|stabili[sz]er|preservative|antioxidant|sweetener|thickener|flavou?r|humectant|improver|acidulant|sequest/i;
const ONLY_PERCENT = /^[^a-z\d]*(?:min(?:imum|\.)?)?[^a-z\d]*(\d+(?:\.\d+)?)\s*%[^a-z\d]*$/i;

function listText(text: string): string {
  const heading = /\bingredients?\s*[:\-\u2013]|^\s*ingredients?\b/i.exec(text);
  let list = heading ? text.slice(heading.index + heading[0].length) : text;
  for (const claim of CLAIM_PHRASES) list = list.replace(claim, ';');
  const end = AFTER_LIST.exec(list);
  return end ? list.slice(0, end.index) : list;
}

interface Part {
  text: string;
  /** The character that ended the part before this one. */
  after: string;
}

function split(text: string): Part[] {
  const parts: Part[] = [];
  let depth = 0;
  let current = '';
  let after = '';
  const push = (by: string) => {
    parts.push({ text: current, after });
    current = '';
    after = by;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
    // A full stop ends a list, but not in "0.5%" or "INS No. 330".
    const stop = ch === '.' && /^(?:\s|$)/.test(text.slice(i + 1)) && !/\b(?:no|nos)$/i.test(current);
    if (depth === 0 && (ch === ',' || ch === ';' || stop)) push(ch);
    else current += ch;
  }
  push('');
  return parts;
}

const lastWords = (s: string) =>
  s
    .split(/\s+and\s+|&/i)
    .pop()!
    .trim();
const tidy = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/^[\s*~#^\u2020\u2013-]+|[\s*~#^\u2020\u2013-]+$/g, '')
    .trim();

function parse(text: string, of: string | null): IngredientItem[] {
  const items: IngredientItem[] = [];
  let section: string | null = null;
  let place: number | null = 0;
  for (const part of split(text)) {
    const full = part.text.replace(/\s+/g, ' ').trim();
    if (!/[a-z0-9?]/i.test(full)) continue;

    let outside = '';
    const brackets: { text: string; of: string }[] = [];
    let depth = 0;
    let inner = '';
    for (const ch of full) {
      if ('([{'.includes(ch) && depth++ === 0) inner = '';
      else if (')]}'.includes(ch) && (depth === 0 || --depth === 0)) {
        if (inner) brackets.push({ text: inner, of: lastWords(outside) });
        inner = '';
      } else if (depth > 0) inner += ch;
      else outside += ch;
    }
    // Text readers sometimes miss the closing bracket.
    if (inner) brackets.push({ text: inner, of: lastWords(outside) });

    // "Noodles: Refined Wheat Flour" starts a section. "Emulsifier: 322" does not.
    const heading = /^([^:.]{1,30}):\s*/.exec(outside);
    if (heading) outside = outside.slice(heading[0].length).replace(/^[^:.]{1,30}:\s*/, '');
    if (heading && part.after !== ',' && !CLASS_HEADING.test(heading[1])) {
      section = tidy(heading[1]);
      place = 0;
    } else if (part.after === '.') place = null;
    if (place !== null) place++;

    let percent: number | null = null;
    const inside: IngredientItem[] = [];
    const own = /(less\s+than\s+|under\s+|up\s+to\s+)?(\d+(?:\.\d+)?)\s*%/i.exec(outside);
    if (own && !own[1]) percent = Number(own[2]);
    for (const b of brackets) {
      const share = ONLY_PERCENT.exec(b.text);
      if (share) percent ??= Number(share[1]);
      else inside.push(...parse(b.text, b.of));
    }
    // "Less than 2% sugar" keeps its words: without the number they would make no sense.
    const bare = own?.[1] ? outside : outside.replace(/[-\u2013]?\s*\d+(?:\.\d+)?\s*%/g, ' ');
    const name = tidy(bare).replace(/^and\s+/i, '');
    items.push({ name: name || tidy(full), full, percent, place, section, inside, of });
  }
  return items;
}

/** The items of an ingredient list, in order. */
export const ingredientItems = (text: string): IngredientItem[] => parse(listText(text), null);

/** What to look for, and where a word does not mean the ingredient itself. */
export interface WordSearch {
  words: RegExp;
  /** Items or brackets where the word names something else, such as "Mango Flavour" or "Oil (Corn)". */
  notIn: RegExp;
  /** Counts in a bracket even after `notIn`: "Fruit flavour (mango pulp)" does hold pulp. */
  evenIn?: RegExp;
}

export interface Hit {
  item: IngredientItem;
  /** The top-level item it is inside, when it is in brackets. */
  within: IngredientItem | null;
}

/**
 * The most exact items that match. An item is replaced by what is in its brackets when that matches too:
 * "Fruit Filling (Sugar, Mango Pulp 12%)" gives the pulp. It stays when it has its own percentage.
 */
export function findItems(items: IngredientItem[], search: WordSearch, within: IngredientItem | null = null): Hit[] {
  return items.flatMap((item) => {
    const here = item.name
      .split(/\s+and\s+|&/i)
      .some((s) => s.search(search.words) !== -1 && s.search(search.notIn) === -1);
    const allowed =
      !item.of || item.of.search(search.notIn) === -1 || (search.evenIn && item.name.search(search.evenIn) !== -1);
    const deeper = findItems(item.inside, search, within ?? item);
    if (!here || !allowed) return deeper;
    const self: Hit = { item, within };
    if (item.percent === null) return deeper.length ? deeper : [self];
    return [self, ...deeper.filter((h) => h.item.percent !== null)];
  });
}
