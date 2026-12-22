import { findProblems, impossibleNutrients, type Problem } from './checks';
import {
  DAILY,
  HIGH_LIMITS,
  SALT_PER_SODIUM,
  TEASPOON,
  type DailyNutrient,
  type FoodKind,
  type LevelNutrient,
} from './limits';
import { NUTRIENTS, type Nutrient, type NutritionReading } from './types';

export type Level = 'low' | 'medium' | 'high';

/** Energy in kcal, sodium in mg, the rest in g. `null` means it is not known: show "not listed", never zero. */
export type Amounts = Record<Nutrient | 'salt', number | null>;

export interface PackDetails {
  /** One serving, in g or ml: the same unit as the table. */
  servingSize?: number | null;
  /** The whole pack, in the same unit. */
  packSize?: number | null;
  /** Needed for a table that is only per serving. Otherwise "per 100 ml" means a drink. */
  kind?: FoodKind;
}

export interface NutritionFacts {
  per100: Amounts;
  perServing: Amounts;
  perPack: Amounts;
  /** Part of an adult's daily amount: 0.5 is half. */
  dailyShare: { perServing: Record<DailyNutrient, number | null>; perPack: Record<DailyNutrient, number | null> };
  /** Level teaspoons, roughly. */
  teaspoons: {
    perServing: { sugars: number | null; salt: number | null };
    perPack: { sugars: number | null; salt: number | null };
  };
  /** Against the UK limits in `limits.ts`. */
  levels: Record<LevelNutrient, Level | null>;
  /** Values that cannot be true are left out of everything above and explained here. */
  problems: Problem[];
}

const positive = (n: number | null | undefined) => (n != null && Number.isFinite(n) && n > 0 ? n : null);
const divide = (a: number | null, b: number | null) => (a === null || b === null ? null : a / b);

function mapRecord<K extends string, T>(keys: readonly K[], f: (k: K) => T): Record<K, T> {
  return Object.fromEntries(keys.map((k) => [k, f(k)])) as Record<K, T>;
}

const AMOUNTS = [...NUTRIENTS, 'salt'] as const;
const DAILY_NUTRIENTS = Object.keys(DAILY) as DailyNutrient[];
const LEVEL_NUTRIENTS = ['fat', 'saturatedFat', 'sugars', 'salt'] as const;

export const sharesOf = (a: Amounts) => mapRecord(DAILY_NUTRIENTS, (n) => divide(a[n], DAILY[n]));
export const spoonsOf = (a: Amounts) => ({
  sugars: divide(a.sugars, TEASPOON.sugar),
  salt: divide(a.salt, TEASPOON.salt),
});

/** Works out everything the results page says about a nutrition table. Results are not rounded. */
export function nutritionFacts(reading: NutritionReading, pack: PackDetails = {}): NutritionFacts {
  const { basis } = reading;
  const problems = findProblems(reading);
  const impossible = impossibleNutrients(problems);
  const printed = (n: Nutrient) => (impossible.has(n) ? null : reading.values[n]);
  const printedAmounts = mapRecord(AMOUNTS, (n) => {
    if (n !== 'salt') return printed(n);
    const sodium = printed('sodium');
    return sodium === null ? null : (sodium * SALT_PER_SODIUM) / 1000;
  });

  const serving = positive(pack.servingSize);
  const packSize = positive(pack.packSize);
  // What one printed column covers, in g or ml. Unknown for a per-serving table without a serving size.
  const covers = basis === '100g' || basis === '100ml' ? 100 : basis === 'serving' ? serving : null;
  const scale = (times: number | null): Amounts =>
    mapRecord(AMOUNTS, (n) => {
      const amount = printedAmounts[n];
      return amount === null || times === null ? null : amount * times;
    });

  const per100 = scale(divide(100, covers));
  const perServing = scale(basis === 'serving' ? 1 : divide(serving, covers));
  const perPack = scale(divide(packSize, covers));

  const kind = pack.kind ?? (basis === '100ml' ? 'drink' : basis === '100g' ? 'food' : null);
  const level = (n: LevelNutrient): Level | null => {
    const amount = per100[n];
    if (kind === null || amount === null) return null;
    const { bigServing, limits } = HIGH_LIMITS[kind];
    const inServing = perServing[n];
    const highServing =
      serving !== null && serving > bigServing && inServing !== null && inServing > limits[n].highPerServing;
    if (amount > limits[n].high || highServing) return 'high';
    return amount <= limits[n].low ? 'low' : 'medium';
  };

  return {
    per100,
    perServing,
    perPack,
    dailyShare: { perServing: sharesOf(perServing), perPack: sharesOf(perPack) },
    teaspoons: { perServing: spoonsOf(perServing), perPack: spoonsOf(perPack) },
    levels: mapRecord(LEVEL_NUTRIENTS, level),
    problems,
  };
}
