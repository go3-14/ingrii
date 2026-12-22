import { nutritionFacts, type PackDetails } from './facts';
import { DAILY, HIGH_LIMITS, type FoodKind, type LevelNutrient } from './limits';
import { amountsIn, formatAmount, formatShare, unitOf, type Portion } from './summary';
import type { NutritionReading } from './types';

/** What a line of the nutrition table means, from FSSAI's labelling regulations. A draft until a person checks it. */
export interface Term {
  text: string;
  ref: string;
  /** The exact words of the source (`DAILY_SOURCE`). */
  evidence: string;
}

/** Keyed by summary row. Protein, carbohydrate and energy have no definition there, so they have none here. */
export const TERMS: Record<string, Term> = {
  sugars: {
    text: 'All the simple sugars in the food: the ones put in, and the ones already in milk or fruit.',
    ref: 'Regulation 5(3)(a)(i)',
    evidence:
      '‘sugars’ means all monosaccharides (glucose, fructose, etc.) and disaccharides (maltose, sucrose, lactose, etc.).',
  },
  addedSugars: {
    text: 'Only the sugar that was put in. It is part of the total sugars, not extra.',
    ref: 'Regulation 5(3)(a)(ii)',
    evidence: '‘added sugars’means monosaccharides and disaccharides added to foods and beverages',
  },
  salt: {
    text: 'Indian labels print sodium, not salt. FSSAI counts 2000 mg of sodium as 5 g of salt.',
    ref: 'Regulation 5(3)(b)',
    evidence: '2000 mg of sodium (5 g salt) requirement for average adult per day',
  },
  saturatedFat: {
    text: 'One kind of fat. It is part of the total fat, not extra.',
    ref: 'Regulation 5(3)(a)(iii)',
    evidence:
      '‘fat’ means total lipids including saturated fat, monounsaturated fat, polyunsaturated fat and trans fat. (A) ‘Saturated fats’ means fatty acids without double bonds.',
  },
  fat: {
    text: 'All the fat in the food, of every kind added together.',
    ref: 'Regulation 5(3)(a)(iii)',
    evidence:
      '‘fat’ means total lipids including saturated fat, monounsaturated fat, polyunsaturated fat and trans fat.',
  },
  transFat: {
    text: 'Another kind of fat, also part of the total. The label does not count trans fat that is there naturally.',
    ref: 'Regulation 5(3)(b)(ii)(C)',
    evidence: 'Total fat (g), saturated fat (g), trans fat (other than naturally occurring trans fat)(g)',
  },
};

const DAILY_KEY = {
  addedSugars: 'addedSugars',
  saturatedFat: 'saturatedFat',
  fat: 'fat',
  transFat: 'transFat',
  energy: 'energy',
} as const;

/** How the numbers of this pack fit together, for one row. Leaves out anything the label does not give. */
export function onThisPack(key: string, reading: NutritionReading, pack: PackDetails, wanted?: Portion): string[] {
  const facts = nutritionFacts(reading, pack);
  const chosen = amountsIn(reading, pack, facts, wanted);
  if (!chosen) return [];
  const { amounts, shares, scope } = chosen;
  const g = (n: number) => formatAmount(n, 'g');
  const out: string[] = [];
  const partOf = (part: number | null, whole: number | null, say: (part: string, whole: string) => string) => {
    if (part !== null && whole !== null && whole > 0) out.push(say(g(part), g(whole)));
  };

  if (key === 'addedSugars') {
    partOf(amounts.addedSugars, amounts.sugars, (p, w) => `${p} of the ${w} of sugar in ${scope} was added.`);
  }
  if (key === 'saturatedFat') {
    partOf(amounts.saturatedFat, amounts.fat, (p, w) => `${p} of the ${w} of fat in ${scope} is saturated.`);
  }
  if (key === 'carbohydrate') {
    partOf(amounts.sugars, amounts.carbohydrate, (p, w) => `${p} of the ${w} in ${scope} is sugar.`);
  }
  if (key === 'salt' && amounts.sodium !== null && amounts.salt !== null) {
    const sodium = formatAmount(amounts.sodium, 'mg');
    out.push(
      `${capital(scope)} has ${sodium} of sodium. Multiply by 2.5 and divide by 1000: ${g(amounts.salt)} of salt.`,
    );
  }

  const daily = key === 'salt' ? 'sodium' : DAILY_KEY[key as keyof typeof DAILY_KEY];
  const share = daily && shares?.[daily];
  if (daily && share != null) {
    const unit = daily === 'sodium' ? 'mg of sodium' : daily === 'energy' ? 'kcal' : 'g';
    out.push(`FSSAI’s daily amount for an adult is ${DAILY[daily]} ${unit}. This is ${formatShare(share)}.`);
  }

  if (key in facts.levels) {
    const n = key as LevelNutrient;
    const level = facts.levels[n];
    const per100 = facts.per100[n];
    const kind: FoodKind = pack.kind ?? (reading.basis === '100ml' ? 'drink' : 'food');
    const { low, high, highPerServing } = HIGH_LIMITS[kind].limits[n];
    if (level && per100 !== null) {
      const per = `100 ${unitOf(reading, pack)}`;
      out.push(
        level === 'high' && per100 <= high
          ? `One serving has ${g(facts.perServing[n] ?? 0)}. For a big serving, the UK calls more than ${highPerServing} g high.`
          : `It has ${g(per100)} in ${per}. For a ${kind}, the UK calls more than ${high} g high, and ${low} g or less low.`,
      );
    }
  }
  return out;
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
