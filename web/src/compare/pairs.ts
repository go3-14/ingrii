import { sodiumFromSalt } from '../nutrition/convert';
import type { ComparedPack } from './types';

/** One pack in a pair, with where and when it was bought. */
export interface PairedProduct extends ComparedPack {
  brand: string;
  /** Country the pack was sold in, as printed on it or on the shop's page. */
  country: string;
  /** Day the pack was checked, `YYYY-MM-DD`. */
  checkedOn: string;
  /** Links to photos of the front, ingredient list and nutrition table. Needed for every pair that is not an example. */
  photos: string[];
}

export interface ProductPair {
  id: string;
  /** Shown as such: "same product" is only for packs a person has confirmed to be one product. */
  match: 'same' | 'closest';
  /** Made up, to show how the screen works. Never counts as a claim about a real product. */
  example: boolean;
  india: PairedProduct;
  abroad: PairedProduct;
}

/**
 * Pairs checked by a person against photos of both packs. Empty until the first one is confirmed:
 * add a pair only with current photos of both packs (see issue #6).
 */
export const CHECKED_PAIRS: ProductPair[] = [];

const made = { brand: 'Sample Foods (made up)', checkedOn: '2026-12-19', photos: [] as string[] };

/** Invented packs, for trying the comparison. Not real products. */
export const EXAMPLE_PAIRS: ProductPair[] = [
  {
    id: 'example-corn-sticks',
    match: 'closest',
    example: true,
    india: {
      ...made,
      name: 'Crunchy corn sticks (India)',
      country: 'India',
      foodType: 'savoury snack',
      text: 'Corn Meal, Refined Palmolein, Salt, Sugar, Spices and Condiments, Flavour Enhancer (635), Colour (150d).',
      nutrition: {
        basis: '100g',
        values: {
          energy: 520,
          protein: 6,
          carbohydrate: 56,
          sugars: 4,
          addedSugars: 3,
          fat: 29,
          saturatedFat: 13,
          transFat: 0.1,
          sodium: 780,
        },
      },
      pack: { servingSize: 30, packSize: 60, kind: 'food' },
    },
    abroad: {
      ...made,
      name: 'Crunchy corn sticks (UK)',
      country: 'United Kingdom',
      foodType: 'savoury snack',
      text: 'Corn Meal, Sunflower Oil, Salt, Sugar, Paprika Powder.',
      nutrition: {
        basis: '100g',
        values: {
          energy: 505,
          protein: 6,
          carbohydrate: 58,
          sugars: 3.5,
          // UK labels often leave added sugars out: it stays not listed, never zero.
          addedSugars: null,
          fat: 26,
          saturatedFat: 3.2,
          transFat: null,
          // The UK label prints salt, 1.4 g.
          sodium: sodiumFromSalt(1.4),
        },
      },
      pack: { servingSize: 25, packSize: 50, kind: 'food' },
    },
  },
  {
    id: 'example-orange-drink',
    match: 'same',
    example: true,
    india: {
      ...made,
      name: 'Fizzy orange drink (India)',
      country: 'India',
      foodType: 'fizzy drink',
      text: 'Carbonated Water, Sugar, Acidity Regulator (330), Preservative (211), Colour (110).',
      nutrition: {
        basis: '100ml',
        values: {
          energy: 46,
          protein: 0,
          carbohydrate: 11.5,
          sugars: 11.5,
          addedSugars: 11.5,
          fat: 0,
          saturatedFat: 0,
          transFat: 0,
          sodium: 12,
        },
      },
      pack: { servingSize: 250, packSize: 750, kind: 'drink' },
    },
    abroad: {
      ...made,
      name: 'Fizzy orange drink (US)',
      country: 'United States',
      foodType: 'fizzy drink',
      text: 'Carbonated Water, High Fructose Corn Syrup, Citric Acid, Sodium Benzoate, Yellow 6.',
      // US labels give one serving (a 355 ml can), not 100 ml.
      nutrition: {
        basis: 'serving',
        values: {
          energy: 160,
          protein: 0,
          carbohydrate: 43,
          sugars: 43,
          addedSugars: 43,
          fat: 0,
          saturatedFat: 0,
          transFat: 0,
          sodium: 55,
        },
      },
      pack: { servingSize: 355, packSize: 355, kind: 'drink' },
    },
  },
];

export const ALL_PAIRS: ProductPair[] = [...CHECKED_PAIRS, ...EXAMPLE_PAIRS];

/** How closely the two packs match, in words. A made-up pair is never called confirmed. */
export function matchLabel(pair: ProductPair): string {
  if (pair.example) return 'These packs are made up, to show how the comparison works.';
  return pair.match === 'same' ? 'Same product, confirmed.' : 'Closest match, not confirmed as the same product.';
}

/** What is missing from a pair. Empty when it is complete. Used by the data test. */
export function pairProblems(pair: ProductPair): string[] {
  const out: string[] = [];
  for (const [side, p] of [
    ['india', pair.india],
    ['abroad', pair.abroad],
  ] as const) {
    if (!p.name.trim()) out.push(`${side}: no name`);
    if (!p.country.trim()) out.push(`${side}: no country`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.checkedOn)) out.push(`${side}: no date`);
    if (!pair.example && p.photos.length === 0) out.push(`${side}: no photos`);
    for (const url of p.photos) if (!/^https:\/\//.test(url)) out.push(`${side}: photo link is not https`);
  }
  if (pair.india.country.trim().toLowerCase() === pair.abroad.country.trim().toLowerCase()) {
    out.push('both packs are from the same country');
  }
  return out;
}

/** The pair a scanned or typed pack belongs to, by its name. Names are compared without case or brackets. */
export function pairFor(title: string, pairs: ProductPair[] = ALL_PAIRS): ProductPair | undefined {
  const key = (s: string) =>
    s
      .replace(/\([^)]*\)/g, ' ')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  const wanted = key(title);
  if (!wanted) return undefined;
  return pairs.find((p) => key(p.india.name) === wanted || key(p.abroad.name) === wanted);
}
