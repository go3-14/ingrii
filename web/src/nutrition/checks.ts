import type { Nutrient, NutritionReading } from './types';

export type ProblemKind =
  /** More than is possible in 100 g or ml. */
  | 'too-large'
  /** A part is larger than its whole, such as sugars above carbohydrate. */
  | 'part-above-whole'
  /** Protein, carbohydrate and fat add up to more than 100 g in 100 g. */
  | 'total-above-100'
  /** Energy is far from what protein, carbohydrate and fat give. One may be misread, but none is impossible. */
  | 'energy-mismatch';

export interface Problem {
  kind: ProblemKind;
  nutrients: Nutrient[];
}

/** Half a gram covers rounding on the pack. */
const ROUNDING = 0.5;
const PARTS: [Nutrient[], Nutrient][] = [
  [['addedSugars'], 'sugars'],
  [['addedSugars'], 'carbohydrate'],
  [['sugars'], 'carbohydrate'],
  [['saturatedFat'], 'fat'],
  [['transFat'], 'fat'],
  [['saturatedFat', 'transFat'], 'fat'],
];

/** The most a nutrient can be per 100 g or ml. Pure fat is 900 kcal; pure salt is about 40 g sodium. */
export const maxPer100 = (n: Nutrient): number => (n === 'energy' ? 900 : n === 'sodium' ? 40_000 : 100);

/** Finds values that cannot be true, or that look misread. Missing values are never a problem. */
export function findProblems({ basis, values: v }: NutritionReading): Problem[] {
  const problems: Problem[] = [];
  const per100 = basis === '100g' || basis === '100ml';

  if (per100) {
    for (const n of Object.keys(v) as Nutrient[]) {
      const value = v[n];
      // A heavy syrup can hold a little more than 100 g in 100 ml, but no nutrient alone gets there.
      if (value !== null && value > maxPer100(n)) problems.push({ kind: 'too-large', nutrients: [n] });
    }
  }

  const flagged = new Set<Nutrient>();
  for (const [parts, whole] of PARTS) {
    const w = v[whole];
    const amounts = parts.map((p) => v[p]);
    if (w === null || amounts.includes(null)) continue;
    const sum = amounts.reduce<number>((total, a) => total + (a ?? 0), 0);
    if (sum <= w + ROUNDING || (parts.length > 1 && flagged.has(whole))) continue;
    // Any of them could be the misread one.
    problems.push({ kind: 'part-above-whole', nutrients: [...parts, whole] });
    flagged.add(whole);
  }

  const { protein, carbohydrate, fat, energy } = v;
  if (protein !== null && carbohydrate !== null && fat !== null) {
    if (basis === '100g' && protein + carbohydrate + fat > 100 + 3 * ROUNDING) {
      problems.push({ kind: 'total-above-100', nutrients: ['protein', 'carbohydrate', 'fat'] });
    }
    if (energy !== null) {
      const expected = 4 * protein + 4 * carbohydrate + 9 * fat;
      // Wide on purpose: fibre, sweeteners and rounding all shift the total.
      if (Math.abs(energy - expected) > Math.max(20, expected * 0.2)) {
        problems.push({ kind: 'energy-mismatch', nutrients: ['energy', 'protein', 'carbohydrate', 'fat'] });
      }
    }
  } else if (energy !== null) {
    // With one of them missing, the others still cannot give more than the energy printed.
    const known = (['protein', 'carbohydrate', 'fat'] as const).filter((n) => v[n] !== null);
    const least = known.reduce((sum, n) => sum + (v[n] ?? 0) * (n === 'fat' ? 9 : 4), 0);
    if (least - energy > Math.max(20, least * 0.2)) {
      problems.push({ kind: 'energy-mismatch', nutrients: ['energy', ...known] });
    }
  }
  return problems;
}

/** Nutrients whose value cannot be trusted. An energy mismatch alone does not blank anything. */
export const impossibleNutrients = (problems: Problem[]): Set<Nutrient> =>
  new Set(problems.filter((p) => p.kind !== 'energy-mismatch').flatMap((p) => p.nutrients));
