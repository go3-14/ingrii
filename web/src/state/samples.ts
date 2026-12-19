import { blankScan, type CurrentScan } from './context';
import type { NutritionValues } from '../nutrition/types';

const sample = (
  title: string,
  text: string,
  basis: '100g' | '100ml',
  values: NutritionValues,
  servingSize: number,
  packSize: number,
): CurrentScan => ({
  ...blankScan('sample'),
  title,
  text,
  nutrition: { basis, values },
  pack: { servingSize, packSize },
});

/** Made-up packs for trying the app without scanning. Not real products: say so wherever they are shown. */
export const SAMPLES: CurrentScan[] = [
  sample(
    'Masala noodles',
    'Noodles: Refined Wheat Flour (Maida), Refined Palm Oil, Iodised Salt, Wheat Gluten, Thickeners (508 & 412), Acidity Regulators (501(i) & 500(i)). Masala: Mixed Spices, Sugar, Iodised Salt, Hydrolysed Vegetable Protein, Flavour Enhancer (635), Colour (150d), Acidity Regulator (330).',
    '100g',
    {
      energy: 440,
      protein: 9,
      carbohydrate: 62,
      sugars: 3,
      addedSugars: 2,
      fat: 17,
      saturatedFat: 8,
      transFat: 0.1,
      sodium: 1100,
    },
    70,
    70,
  ),
  sample(
    'Cream biscuits',
    'Refined Wheat Flour (Maida), Sugar, Refined Palmolein, Invert Sugar Syrup, Cocoa Solids, Maize Starch, Raising Agents (503(ii), 500(ii)), Iodised Salt, Emulsifiers (322, 471), Colour (150c), Nature Identical and Artificial (Vanilla) Flavouring Substances.',
    '100g',
    {
      energy: 484,
      protein: 5,
      carbohydrate: 71,
      sugars: 36,
      addedSugars: 35,
      fat: 20,
      saturatedFat: 9.5,
      transFat: 0.1,
      sodium: 250,
    },
    30,
    120,
  ),
  sample(
    'Cola drink',
    'Carbonated Water, Sugar, Acidity Regulator (338), Caffeine, Colour (150d), Natural Flavouring Substances.',
    '100ml',
    {
      energy: 42,
      protein: 0,
      carbohydrate: 10.5,
      sugars: 10.5,
      addedSugars: 10.5,
      fat: 0,
      saturatedFat: 0,
      transFat: 0,
      sodium: 10,
    },
    200,
    600,
  ),
];
