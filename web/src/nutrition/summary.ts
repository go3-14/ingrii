import type { ProblemKind } from './checks';
import { nutritionFacts, type Level, type PackDetails } from './facts';
import type { Nutrient, NutritionReading } from './types';

export const NUTRIENT_NAME: Record<Nutrient, string> = {
  energy: 'Energy',
  protein: 'Protein',
  carbohydrate: 'Carbohydrate',
  sugars: 'Total sugars',
  addedSugars: 'Added sugars',
  fat: 'Total fat',
  saturatedFat: 'Saturated fat',
  transFat: 'Trans fat',
  sodium: 'Sodium',
};
export const NUTRIENT_UNIT: Record<Nutrient, string> = {
  energy: 'kcal',
  protein: 'g',
  carbohydrate: 'g',
  sugars: 'g',
  addedSugars: 'g',
  fat: 'g',
  saturatedFat: 'g',
  transFat: 'g',
  sodium: 'mg',
};

const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** What to tell the person checking the reading. */
export function problemText(kind: ProblemKind, nutrients: Nutrient[]): string {
  const names = nutrients.map((n) => NUTRIENT_NAME[n].toLowerCase());
  switch (kind) {
    case 'too-large':
      return `The value for ${list(names)} is more than 100 g or ml can hold.`;
    case 'part-above-whole':
      return `${capital(list(names.slice(0, -1)))} can't be more than ${names[names.length - 1]}. One of them may be misread.`;
    case 'total-above-100':
      return `${capital(list(names))} add up to more than 100 g.`;
    case 'energy-mismatch':
      return `Energy doesn't fit with ${list(names.slice(1))}. One of them may be misread.`;
  }
}

export interface SummaryRow {
  key: string;
  name: string;
  /** "12 g". `null` means not listed. */
  amount: string | null;
  /** Teaspoons and share of a day, in words. */
  detail: string | null;
  /** Per 100 g or ml, against UK limits. `undefined` when there is no such limit for this row. */
  level?: Level | null;
}

export interface NutritionSummary {
  /** What the amounts are for: "the whole pack (70 g)". */
  scope: string;
  rows: SummaryRow[];
  problems: string[];
}

export function formatAmount(n: number, unit: string): string {
  const shown = unit === 'kcal' || unit === 'mg' || n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  // Never round a small amount to a plain zero.
  return shown === 0 && n > 0 ? `under ${unit === 'g' ? 0.1 : 1} ${unit}` : `${shown} ${unit}`;
}

export function formatSpoons(n: number): string | null {
  if (n === 0) return null;
  const halves = Math.round(n * 2) / 2;
  if (n < 0.2) return 'less than a quarter teaspoon';
  if (n < 0.375) return 'about a quarter teaspoon';
  if (halves <= 0.5) return 'about half a teaspoon';
  return `about ${halves} teaspoon${halves === 1 ? '' : 's'}`;
}

export function formatShare(n: number): string {
  const percent = Math.round(n * 100);
  return `${percent === 0 && n > 0 ? 'under 1' : percent}% of an adult's day`;
}

/** How much of the pack the amounts are for. */
export type Portion = 'pack' | 'serving' | '100';

/** The portions we can work out for this label, starting with the one shown first: what a person is likeliest to eat. */
export function portionsFor(reading: NutritionReading, pack: PackDetails): Portion[] {
  if (reading.basis === null) return [];
  const hasPack = pack.packSize != null && pack.packSize > 0 && (reading.basis !== 'serving' || !!pack.servingSize);
  const hasServing = reading.basis === 'serving' || (pack.servingSize != null && pack.servingSize > 0);
  const has100 = reading.basis !== 'serving' || !!pack.servingSize;
  return [
    ...(hasPack ? ['pack' as const] : []),
    ...(hasServing ? ['serving' as const] : []),
    ...(has100 ? ['100' as const] : []),
  ];
}

/** The nutrition part of the results: for the whole pack if we know its size, else a serving, else 100 g. */
export function summarise(reading: NutritionReading, pack: PackDetails, wanted?: Portion): NutritionSummary | null {
  if (reading.basis === null) return null;
  const portions = portionsFor(reading, pack);
  const portion = wanted && portions.includes(wanted) ? wanted : portions[0];
  const facts = nutritionFacts(reading, pack);
  const unit = reading.basis === '100ml' || (reading.basis === 'serving' && pack.kind === 'drink') ? 'ml' : 'g';
  const [scope, amounts, shares, spoons] =
    portion === 'pack'
      ? [`the whole pack (${pack.packSize} ${unit})`, facts.perPack, facts.dailyShare.perPack, facts.teaspoons.perPack]
      : portion === 'serving'
        ? [
            `one serving${pack.servingSize ? ` (${pack.servingSize} ${unit})` : ''}`,
            facts.perServing,
            facts.dailyShare.perServing,
            facts.teaspoons.perServing,
          ]
        : [`100 ${unit}`, facts.per100, null, null];

  const row = (
    key: keyof typeof amounts,
    name: string,
    spoon: number | null | undefined,
    share: number | null | undefined,
    level?: Level | null,
  ): SummaryRow => {
    const amount = amounts[key];
    const parts = [spoon == null ? null : formatSpoons(spoon), share == null ? null : formatShare(share)];
    return {
      key,
      name,
      amount: amount === null ? null : formatAmount(amount, key === 'energy' ? 'kcal' : 'g'),
      detail: amount === null ? null : parts.filter(Boolean).join(', ') || null,
      level,
    };
  };
  return {
    scope,
    rows: [
      row('sugars', 'Total sugars', spoons?.sugars, null, facts.levels.sugars),
      row('addedSugars', 'Added sugars', null, shares?.addedSugars),
      row('salt', 'Salt', spoons?.salt, shares?.sodium, facts.levels.salt),
      row('saturatedFat', 'Saturated fat', null, shares?.saturatedFat, facts.levels.saturatedFat),
      row('fat', 'Total fat', null, shares?.fat, facts.levels.fat),
      row('transFat', 'Trans fat', null, shares?.transFat),
      row('carbohydrate', 'Carbohydrate', null, null),
      row('protein', 'Protein', null, null),
      row('energy', 'Energy', null, null),
    ],
    problems: facts.problems.map((p) => problemText(p.kind, p.nutrients)),
  };
}
