import { emptyValues, type Nutrient, type NutritionReading } from './types';

// Order matters: "saturated fat" and "added sugars" must be tried before "fat" and "sugars".
const ROWS: [Nutrient, RegExp][] = [
  ['addedSugars', /\badded\s+sugars?\b/i],
  ['sugars', /\b(?:total\s+|of\s+which\s+)?sugars?\b/i],
  ['saturatedFat', /\bsaturated(?:\s+(?:fat(?:ty\s+acids?)?|fats))?\b/i],
  ['transFat', /\btrans\b(?:[\s-]*fat(?:ty\s+acids?|s)?)?/i],
  ['fat', /\b(?:total\s+)?fats?\b/i],
  ['carbohydrate', /\b(?:total\s+)?carbohydrates?\b/i],
  ['protein', /\bproteins?\b/i],
  ['sodium', /\bsodium\b/i],
  ['energy', /\b(?:energy|calories)\b/i],
];
// Other kinds of fat that would otherwise be read as the total.
const IGNORED = /\b(?:mono|poly)[\s-]*unsaturated|\bmufa\b|\bpufa\b|\bomega\b|\bcalories from\b/i;
const NUMBER = /(\d+(?:\.\d+)?)\s*(kcal|kj|mg|g|%)?(?![\d.])/gi;

const PER_100 = /\b(?:per\s*)?100\s*(g|ml)\b/i;
const PER_SERVING = /\bper\s+(?:serv(?:e|ing)|pack|portion)\b/i;

/**
 * Reads a nutrition table from plain OCR text, one nutrient per line. Takes the per-100 column when
 * there is one. Anything uncertain stays null for the person to fill in.
 */
export function parseNutrition(text: string): NutritionReading {
  const values = emptyValues();
  const per100 = PER_100.exec(text);
  const perServing = PER_SERVING.exec(text);
  // Which number on a row is the per-100 one, when a per-serving column is printed first.
  const column = per100 && perServing && perServing.index < per100.index ? 1 : 0;

  for (const line of text.split('\n')) {
    if (IGNORED.test(line)) continue;
    const row = ROWS.find(([, re]) => re.test(line));
    if (!row || values[row[0]] !== null) continue;
    const [nutrient, re] = row;
    const label = re.exec(line);
    if (!label) continue;
    const rest = line.slice(label.index + label[0].length);
    const labelUnit = /^[^\d]*\b(kcal|kj|mg|g)\b/i.exec(rest)?.[1]?.toLowerCase();
    const numbers = [...rest.matchAll(NUMBER)]
      .map((m) => ({ value: Number(m[1]), unit: m[2]?.toLowerCase() ?? labelUnit }))
      .filter((n) => n.unit !== '%' && n.unit !== 'kj');
    const pick = numbers[column] ?? (column === 0 ? undefined : numbers.length === 1 ? numbers[0] : undefined);
    if (!pick) continue;
    values[nutrient] = nutrient === 'sodium' && pick.unit === 'g' ? pick.value * 1000 : pick.value;
  }

  const basis = per100 ? (per100[1].toLowerCase() === 'ml' ? '100ml' : '100g') : perServing ? 'serving' : null;
  return { basis, values };
}
