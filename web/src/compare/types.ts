import type { PackDetails } from '../nutrition/facts';
import type { NutritionReading } from '../nutrition/types';

/** What one pack says, as read or typed. The comparison is worked out from this only. */
export interface ComparedPack {
  name: string;
  /** Ingredient list as printed. */
  text: string;
  /** `null` when there is no nutrition table. */
  nutrition: NutritionReading | null;
  pack: PackDetails;
  /** What kind of food it is, in plain words ("instant noodles"). Used only to warn when two packs differ. */
  foodType?: string | null;
}

/** A nutrient compared per 100 g or ml. */
export type MeasureKey = 'sugars' | 'saturatedFat' | 'fat' | 'salt';

export interface MeasureRow {
  key: MeasureKey;
  label: string;
  /** Grams per 100 g or ml. `null` means not listed or not known: never zero. */
  a: number | null;
  b: number | null;
  /** How far apart, as a share of the larger one (0 to 1). `null` when either is not known. */
  gap: number | null;
  /** Equal as far as a printed label can tell. */
  same: boolean;
}

export interface NamedAdditive {
  code: string;
  name: string;
}

export interface Comparison {
  /** Biggest difference first. Rows with a missing value come last. */
  rows: MeasureRow[];
  colours: { a: NamedAdditive[]; b: NamedAdditive[] };
  /** Colours each label names in words that match nothing in our data, as printed. Never given a code. */
  colourNames: { a: string[]; b: string[] };
  /** The label mentions colour but none could be matched: never show this as "none". */
  colourUnmatched: { a: boolean; b: boolean };
  /** First item of each ingredient list. `same` is `null` when either list is empty. */
  mainIngredient: { a: string | null; b: string | null; same: boolean | null };
  /** Plain sentences the screen shows above the results. */
  warnings: string[];
}
