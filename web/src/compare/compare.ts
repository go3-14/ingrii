import type { AdditiveIndex } from '../data/index';
import { nutritionFacts } from '../nutrition/facts';
import { coloursIn } from './colours';
import type { Comparison, ComparedPack, MeasureKey, MeasureRow } from './types';

const MEASURES: { key: MeasureKey; label: string }[] = [
  { key: 'sugars', label: 'Total sugars' },
  { key: 'saturatedFat', label: 'Saturated fat' },
  { key: 'fat', label: 'Total fat' },
  { key: 'salt', label: 'Salt' },
];

/**
 * A smaller gap than this says nothing, in grams. Labels round sugars and fats to 0.1 g. Salt is worked out
 * from sodium in mg, so it is known more finely: 0.1 g would call 5 mg and 44 mg of sodium the same.
 */
const SAME_WITHIN: Record<MeasureKey, number> = { sugars: 0.1, saturatedFat: 0.1, fat: 0.1, salt: 0.01 };

/** Removes anything in brackets, even when nested. */
function withoutBrackets(text: string): string {
  let depth = 0;
  let out = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0) out += ch;
  }
  return out;
}

/** The first item of an ingredient list, without its brackets: "Wheat Flour (Maida) (60%), Sugar" -> "Wheat Flour". */
export function firstIngredient(text: string): string | null {
  const outside = withoutBrackets(text).replace(/^\s*ingredients?\s*[:-]?\s*/i, '');
  const first = outside
    .split(/[,;]/)[0]
    // A section heading comes first on many packs: "Noodles: Refined Wheat Flour".
    .replace(/^[^:.]{1,30}:\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return first || null;
}

function row(key: MeasureKey, label: string, a: number | null, b: number | null): MeasureRow {
  if (a === null || b === null) return { key, label, a, b, gap: null, same: false };
  const biggest = Math.max(a, b);
  const gap = biggest === 0 ? 0 : Math.abs(a - b) / biggest;
  return { key, label, a, b, gap, same: Math.abs(a - b) <= SAME_WITHIN[key] + 1e-9 };
}

const rank = (r: MeasureRow) => (r.gap === null ? -1 : r.same ? 0 : r.gap);

/** Amounts per 100 g or ml for one pack. Everything is `null` when there is no usable table. */
function per100(p: ComparedPack): Record<MeasureKey, number | null> {
  if (!p.nutrition) return { sugars: null, saturatedFat: null, fat: null, salt: null };
  const { per100 } = nutritionFacts(p.nutrition, p.pack);
  return { sugars: per100.sugars, saturatedFat: per100.saturatedFat, fat: per100.fat, salt: per100.salt };
}

const isDrink = (p: ComparedPack) => p.pack.kind === 'drink' || (!p.pack.kind && p.nutrition?.basis === '100ml');
const isFood = (p: ComparedPack) => p.pack.kind === 'food' || (!p.pack.kind && p.nutrition?.basis === '100g');

/**
 * Sets two packs side by side, per 100 g or ml. It states what differs and names no winner: a label cannot
 * show that one pack is cheaper, better or of lower quality. A value that is not known stays `null`.
 */
export function comparePacks(a: ComparedPack, b: ComparedPack, index: AdditiveIndex): Comparison {
  const amountsA = per100(a);
  const amountsB = per100(b);
  const rows = MEASURES.map((m, i) => ({ r: row(m.key, m.label, amountsA[m.key], amountsB[m.key]), i }))
    // Biggest difference first, then rows that are the same, then rows with a missing value. Ties keep their order.
    .sort((x, y) => rank(y.r) - rank(x.r) || x.i - y.i)
    .map((x) => x.r);

  const warnings: string[] = [];
  const typeA = a.foodType?.trim().toLowerCase();
  const typeB = b.foodType?.trim().toLowerCase();
  if (typeA && typeB && typeA !== typeB) {
    warnings.push(
      `These are different kinds of food (${a.foodType} and ${b.foodType}), so a gap may just reflect that.`,
    );
  }
  if ((isDrink(a) && isFood(b)) || (isFood(a) && isDrink(b))) {
    warnings.push('One of these is a drink and the other is not, so per 100 g and per 100 ml are not like for like.');
  }
  for (const p of [a, b]) {
    if (!p.nutrition) warnings.push(`${p.name} has no nutrition table, so its values are not listed.`);
  }

  const coloursA = coloursIn(a.text, index);
  const coloursB = coloursIn(b.text, index);
  const mainA = firstIngredient(a.text);
  const mainB = firstIngredient(b.text);
  return {
    rows,
    colours: { a: coloursA.found, b: coloursB.found },
    colourNames: { a: coloursA.named, b: coloursB.named },
    colourUnmatched: { a: coloursA.unmatched, b: coloursB.unmatched },
    mainIngredient: {
      a: mainA,
      b: mainB,
      same: mainA && mainB ? mainA.toLowerCase() === mainB.toLowerCase() : null,
    },
    warnings,
  };
}

/** Grams for the comparison: enough decimals that two different values never look equal ("11.5 g" and "12.1 g"). */
export function formatGrams(n: number): string {
  if (n === 0) return '0 g';
  const shown = n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return shown === 0 ? 'under 0.01 g' : `${shown} g`;
}
