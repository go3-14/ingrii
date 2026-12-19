/**
 * Every outside number the nutrition facts rely on, with its source. Change limits here only.
 * When India notifies its own "high" limits, replace HIGH_LIMITS and its source.
 */
export interface Source {
  title: string;
  url: string;
  /** When the figures were last compared with a source. */
  checked: string;
  /** Anything the reader of this file should know about that check. */
  note?: string;
}

/** Adult amounts for one day. Sodium in mg, energy in kcal, the rest in g. */
export const DAILY = {
  energy: 2000,
  fat: 67,
  saturatedFat: 22,
  transFat: 2,
  addedSugars: 50,
  sodium: 2000,
} as const;
export type DailyNutrient = keyof typeof DAILY;

export const DAILY_SOURCE: Source = {
  title: 'FSSAI, Food Safety and Standards (Labelling and Display) Regulations, 2020, version IX (4 December 2026)',
  url: 'https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf',
  checked: '2026-12-19',
};

export type LevelNutrient = 'fat' | 'saturatedFat' | 'sugars' | 'salt';
export type FoodKind = 'food' | 'drink';

interface LevelLimits {
  /** Low is at or below this, per 100 g or ml. */
  low: number;
  /** High is above this, per 100 g or ml. */
  high: number;
  /** Also high when one serving has more than this, for servings above `bigServing`. */
  highPerServing: number;
}

/** Grams. Sugars means total sugars. */
export const HIGH_LIMITS: Record<FoodKind, { bigServing: number; limits: Record<LevelNutrient, LevelLimits> }> = {
  food: {
    bigServing: 100,
    limits: {
      fat: { low: 3, high: 17.5, highPerServing: 21 },
      saturatedFat: { low: 1.5, high: 5, highPerServing: 6 },
      sugars: { low: 5, high: 22.5, highPerServing: 27 },
      salt: { low: 0.3, high: 1.5, highPerServing: 1.8 },
    },
  },
  drink: {
    bigServing: 150,
    limits: {
      fat: { low: 1.5, high: 8.75, highPerServing: 10.5 },
      saturatedFat: { low: 0.75, high: 2.5, highPerServing: 3 },
      sugars: { low: 2.5, high: 11.25, highPerServing: 13.5 },
      salt: { low: 0.3, high: 0.75, highPerServing: 0.9 },
    },
  },
};

/** These are UK limits: always say so next to a "high" or "low". */
export const HIGH_LIMITS_SOURCE: Source = {
  title: 'UK Department of Health, front of pack nutrition label guidance (November 2016), tables 2 and 3',
  url: 'https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf',
  checked: '2026-12-19',
};

/** Salt is sodium x 2.5. */
export const SALT_PER_SODIUM = 2.5;

/** Rough weights of one level teaspoon, only for picturing an amount: always say "about". */
export const TEASPOON = {
  /** The NHS gives 6 g of salt as around 1 level teaspoon. */
  salt: 6,
  /** Common kitchen figure (4 to 4.2 g). No official source found. */
  sugar: 4,
} as const;
