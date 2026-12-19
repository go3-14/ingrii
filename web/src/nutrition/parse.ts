import { emptyValues, type Nutrient, type NutritionReading, type NutritionValues } from './types';

// Text readers often lose spaces ("TotalFat"), so they are optional. Order matters: the specific
// names must be tried before "fat" and "sugars". `null` marks rows that are not collected.
const LABELS: [Nutrient | null, string][] = [
  [null, '(?:mono|poly)[\\s-]*unsaturated(?:\\s*fat(?:ty\\s*acids?|s)?)?'],
  [null, '(?:energy|calories)\\s*from\\s*fat'],
  ['addedSugars', 'added\\s*sugars?'],
  ['sugars', '(?:total\\s*)?sugars?'],
  ['saturatedFat', 'saturated(?:\\s*fat(?:ty\\s*acids?|s)?)?'],
  ['transFat', 'trans[\\s-]*fat(?:ty\\s*acids?|s)?'],
  ['fat', '(?:total\\s*)?fats?'],
  ['carbohydrate', '(?:total\\s*)?carbohydrates?'],
  ['protein', 'proteins?'],
  ['sodium', 'sodium'],
  ['energy', 'energy|calories'],
  [null, 'cholesterol|fib(?:re|er)|salt|calcium|iron|zinc|vitamin|mufa|pufa'],
];
const LABEL = new RegExp(`(?<![a-z])(?:${LABELS.map(([, re]) => `(${re})`).join('|')})(?![a-z]{2})`, 'gi');
const NUMBER = /(\d+(?:\.\d+)?)\s*(kcal|kj|mg|g|%)?(?![\d.])/gi;

const PER_100 = /(?<![\d.])100\s*(g|ml)(?![a-z])/i;
const PER_SERVING = /\bper\s*(?:serv(?:e|ing)|pack|portion)\b/i;

/** The most a nutrient can be per 100 g or ml. Anything above is a misread. */
const limit = (n: Nutrient) => (n === 'energy' ? 900 : n === 'sodium' ? 40_000 : 100);

interface Found {
  value: number;
  unit: string | undefined;
}

/** Blanks values that cannot be true together, such as more sugar than carbohydrate. */
function dropImpossible(v: NutritionValues): void {
  const pairs: [Nutrient, Nutrient][] = [
    ['addedSugars', 'sugars'],
    ['sugars', 'carbohydrate'],
    ['saturatedFat', 'fat'],
    ['transFat', 'fat'],
  ];
  const bad = new Set<Nutrient>();
  for (const [part, whole] of pairs) {
    const p = v[part];
    const w = v[whole];
    // We cannot tell which of the two was misread. Half a gram of slack covers rounding on the pack.
    if (p !== null && w !== null && p > w + 0.5) bad.add(part).add(whole);
  }
  for (const n of bad) v[n] = null;
}

/**
 * Reads a nutrition table from plain OCR text: one nutrient per line, or a running sentence. Takes
 * the per-100 column when there is one. Anything doubtful stays null for the person to fill in.
 */
export function parseNutrition(text: string): NutritionReading {
  const values = emptyValues();
  const per100 = PER_100.exec(text);
  const perServing = PER_SERVING.exec(text);
  // Which number on a row is the per-100 one, when a per-serving column is printed first.
  const column = per100 && perServing && perServing.index < per100.index && /%/.test(text) === false ? 1 : 0;

  const rows: { nutrient: Nutrient; labelUnit: string | undefined; numbers: Found[] }[] = [];
  for (const line of text.split('\n')) {
    const labels = [...line.matchAll(LABEL)];
    labels.forEach((m, i) => {
      const nutrient = LABELS[m.slice(1).findIndex((g) => g !== undefined)][0];
      if (!nutrient || rows.some((r) => r.nutrient === nutrient)) return;
      const rest = line
        .slice(m.index + m[0].length, labels[i + 1]?.index)
        // The unit in "Protein (g)" is often read as a digit: "(9)", "(0)", "(8)", "(2)".
        .replace(/^\s*\(\s*[0-9]\s*\)/, ' (g) ');
      const labelUnit = /^[^\d]*?\b(kcal|kj|mg|g)\b/i.exec(rest)?.[1]?.toLowerCase();
      const numbers = [...rest.matchAll(NUMBER)]
        // No label prints "09": it is "0 g" or "0.9" misread.
        .filter((n) => !/^0\d/.test(n[1]))
        .map((n) => ({ value: Number(n[1]), unit: n[2]?.toLowerCase() }))
        .filter((n) => n.unit !== '%' && (n.unit ?? labelUnit) !== 'kj');
      if (numbers.length) rows.push({ nutrient, labelUnit, numbers });
    });
  }

  // When this label prints units after its numbers, a number without one is suspect: "0.2 g" is
  // easily read as "0.29".
  const unitsAfterNumbers = rows.filter((r) => r.numbers[0].unit === 'g').length >= 2;
  for (const { nutrient, labelUnit, numbers } of rows) {
    const pick = numbers[column] ?? (numbers.length === 1 ? numbers[0] : undefined);
    if (!pick) continue;
    if (unitsAfterNumbers && !pick.unit && !labelUnit) continue;
    const unit = pick.unit ?? labelUnit;
    const value = nutrient === 'sodium' && unit === 'g' ? pick.value * 1000 : pick.value;
    if (value <= limit(nutrient)) values[nutrient] = value;
  }
  dropImpossible(values);

  const basis = per100 ? (per100[1].toLowerCase() === 'ml' ? '100ml' : '100g') : perServing ? 'serving' : null;
  return { basis, values };
}
