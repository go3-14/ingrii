/** Nutrients Indian labels must or commonly do list. Energy is in kcal, sodium in mg, everything else in g. */
export const NUTRIENTS = [
  'energy',
  'protein',
  'carbohydrate',
  'sugars',
  'addedSugars',
  'fat',
  'saturatedFat',
  'transFat',
  'sodium',
] as const;
export type Nutrient = (typeof NUTRIENTS)[number];

/** Values as printed. `null` means not listed or not readable: never treat it as zero. */
export type NutritionValues = Record<Nutrient, number | null>;

export interface NutritionReading {
  /** What the values are for. `null` when the label does not say or it could not be read. */
  basis: '100g' | '100ml' | 'serving' | null;
  values: NutritionValues;
}

export const emptyValues = (): NutritionValues =>
  Object.fromEntries(NUTRIENTS.map((n) => [n, null])) as NutritionValues;
