import type { ProblemKind } from './checks';
import {
  nutritionFacts,
  sharesOf,
  spoonsOf,
  type Amounts,
  type Level,
  type NutritionFacts,
  type PackDetails,
} from './facts';
import type { DailyNutrient } from './limits';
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

/** How much of the pack the amounts are for. A number is the person's own amount, in g or ml. */
export type Portion = 'pack' | 'serving' | '100' | number;

/** The portions we can work out for this label. Any amount works too when '100' is among them. */
export function portionsFor(reading: NutritionReading, pack: PackDetails): Exclude<Portion, number>[] {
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

/** Our own cut-offs for a pack that one person is unlikely to finish at once. They only choose what is shown first. */
const SHARED_PACK = { servings: 4, g: 250, ml: 750 };

export const unitOf = (reading: NutritionReading, pack: PackDetails): 'g' | 'ml' =>
  reading.basis === '100ml' || (reading.basis === 'serving' && pack.kind === 'drink') ? 'ml' : 'g';

/** The portion shown first: the whole pack, unless it is clearly for sharing. */
export function defaultPortion(reading: NutritionReading, pack: PackDetails): Portion | undefined {
  const portions = portionsFor(reading, pack);
  const { packSize, servingSize } = pack;
  if (portions[0] !== 'pack' || packSize == null) return portions[0];
  const shared = servingSize
    ? packSize / servingSize >= SHARED_PACK.servings
    : packSize > SHARED_PACK[unitOf(reading, pack)];
  return shared ? portions[1] : 'pack';
}

export interface PortionAmounts {
  portion: Portion;
  scope: string;
  amounts: Amounts;
  /** `null` for plain 100 g or ml: nobody said that is what is eaten. */
  shares: Record<DailyNutrient, number | null> | null;
  spoons: { sugars: number | null; salt: number | null } | null;
}

/** The amounts in a portion. A portion this label cannot give falls back to the default. */
export function amountsIn(
  reading: NutritionReading,
  pack: PackDetails,
  facts: NutritionFacts,
  wanted?: Portion,
): PortionAmounts | null {
  const portions = portionsFor(reading, pack);
  const unit = unitOf(reading, pack);
  const { per100 } = facts;
  if (typeof wanted === 'number' && wanted > 0 && portions.includes('100')) {
    const amounts = Object.fromEntries(
      Object.entries(per100).map(([k, v]) => [k, v === null ? null : (v * wanted) / 100]),
    ) as Amounts;
    return {
      portion: wanted,
      scope: `${wanted} ${unit}`,
      amounts,
      shares: sharesOf(amounts),
      spoons: spoonsOf(amounts),
    };
  }
  const portion = typeof wanted === 'string' && portions.includes(wanted) ? wanted : defaultPortion(reading, pack);
  if (portion === undefined) return null;
  if (portion === '100') return { portion, scope: `100 ${unit}`, amounts: per100, shares: null, spoons: null };
  const key = portion === 'pack' ? 'perPack' : 'perServing';
  return {
    portion,
    scope:
      portion === 'pack'
        ? `the whole pack (${pack.packSize} ${unit})`
        : `one serving${pack.servingSize ? ` (${pack.servingSize} ${unit})` : ''}`,
    amounts: facts[key],
    shares: facts.dailyShare[key],
    spoons: facts.teaspoons[key],
  };
}

/** The nutrition part of the results, for what a person is likeliest to eat or for the portion they picked. */
export function summarise(reading: NutritionReading, pack: PackDetails, wanted?: Portion): NutritionSummary | null {
  const facts = nutritionFacts(reading, pack);
  const chosen = amountsIn(reading, pack, facts, wanted);
  if (!chosen) return null;
  const { scope, amounts, shares, spoons } = chosen;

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
