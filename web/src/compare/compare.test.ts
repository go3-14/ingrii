import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { IndiaAdditive, IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { sodiumFromSalt } from '../nutrition/convert';
import { emptyValues, type NutritionValues } from '../nutrition/types';
import { comparePacks, firstIngredient, formatGrams } from './compare';
import type { ComparedPack } from './types';

const colour: IndiaAdditive = {
  code: 'E150d',
  ins: '150d',
  name: 'Caramel IV - sulphite ammonia caramel',
  variants: [],
  about: null,
  jobs: ['Colour'],
  fssai: { generalUse: false, foodGroups: [] },
  labelWarnings: [],
  seenOnPacks: null,
};
const acid: IndiaAdditive = { ...colour, code: 'E330', ins: '330', name: 'Citric acid', jobs: ['Acidity regulator'] };
const india = { additives: [colour, acid], jobs: {}, sources: {} } as unknown as IndiaDataset;
const legacy = { version: 't', source: 't', additives: [] } as unknown as Dataset;
const index = buildIndex(legacy, india);

const values = (v: Partial<NutritionValues>): NutritionValues => ({ ...emptyValues(), ...v });
const pack = (over: Partial<ComparedPack>): ComparedPack => ({
  name: 'Pack',
  text: 'Sugar, Water',
  nutrition: { basis: '100g', values: values({ sugars: 10, saturatedFat: 2, fat: 5, sodium: 400 }) },
  pack: {},
  ...over,
});

const row = (c: ReturnType<typeof comparePacks>, key: string) => c.rows.find((r) => r.key === key)!;

describe('comparePacks', () => {
  it('compares per 100 g, with salt worked out from sodium', () => {
    const c = comparePacks(pack({}), pack({}), index);
    expect(row(c, 'salt').a).toBeCloseTo(1);
    expect(row(c, 'sugars').a).toBe(10);
  });

  it('puts the biggest difference first', () => {
    const a = pack({
      nutrition: { basis: '100g', values: values({ sugars: 10, saturatedFat: 2, fat: 20, sodium: 400 }) },
    });
    const b = pack({
      nutrition: { basis: '100g', values: values({ sugars: 11, saturatedFat: 8, fat: 20, sodium: 400 }) },
    });
    const c = comparePacks(a, b, index);
    expect(c.rows[0].key).toBe('saturatedFat');
    expect(row(c, 'saturatedFat').gap).toBeCloseTo(0.75);
  });

  it('lists a row that counts as the same after one that differs, even when its share is bigger', () => {
    const drink = (sugars: number, sodium: number) =>
      pack({ nutrition: { basis: '100ml', values: values({ sugars, sodium }) } });
    const c = comparePacks(drink(11.5, 12), drink(12.1, 15), index);
    expect(row(c, 'salt').same).toBe(true);
    expect(c.rows.slice(0, 2).map((r) => r.key)).toEqual(['sugars', 'salt']);
  });

  it('shows packs that match as the same', () => {
    const c = comparePacks(pack({}), pack({}), index);
    expect(c.rows.every((r) => r.same)).toBe(true);
    expect(row(c, 'fat').gap).toBe(0);
  });

  it('converts a per-serving table using the serving size', () => {
    const us = pack({
      nutrition: { basis: 'serving', values: values({ sugars: 6, saturatedFat: 1, fat: 3, sodium: 200 }) },
      pack: { servingSize: 30 },
    });
    const c = comparePacks(us, pack({}), index);
    expect(row(c, 'sugars').a).toBeCloseTo(20);
    expect(row(c, 'sugars').b).toBe(10);
  });

  it('leaves a per-serving table without a serving size as not known, never zero', () => {
    const us = pack({ nutrition: { basis: 'serving', values: values({ sugars: 6 }) } });
    const r = row(comparePacks(us, pack({}), index), 'sugars');
    expect(r.a).toBeNull();
    expect(r.gap).toBeNull();
    expect(r.same).toBe(false);
  });

  it('does not invent a difference from a missing value, and lists it last', () => {
    const a = pack({
      nutrition: { basis: '100g', values: values({ sugars: 10, saturatedFat: null, fat: 5, sodium: 400 }) },
    });
    const c = comparePacks(a, pack({}), index);
    expect(row(c, 'saturatedFat').a).toBeNull();
    expect(row(c, 'saturatedFat').gap).toBeNull();
    expect(c.rows[c.rows.length - 1].key).toBe('saturatedFat');
  });

  it('takes UK salt converted to sodium and compares it with Indian sodium', () => {
    const uk = pack({
      nutrition: { basis: '100g', values: values({ sugars: 10, saturatedFat: 2, fat: 5, sodium: sodiumFromSalt(1) }) },
    });
    const r = row(comparePacks(uk, pack({}), index), 'salt');
    expect(r.a).toBeCloseTo(1);
    expect(r.same).toBe(true);
  });

  it('does not call different amounts of salt the same', () => {
    const drink = (sodium: number) => pack({ nutrition: { basis: '100ml', values: values({ sodium }) } });
    expect(row(comparePacks(drink(5), drink(44), index), 'salt').same).toBe(false);
    expect(row(comparePacks(drink(5), drink(7), index), 'salt').same).toBe(true);
  });

  it('copes with no nutrition table at all', () => {
    const c = comparePacks(pack({ nutrition: null }), pack({}), index);
    expect(c.rows.every((r) => r.a === null)).toBe(true);
    expect(c.warnings.some((w) => w.includes('no nutrition table'))).toBe(true);
  });

  it('never names a winner', () => {
    const c = comparePacks(pack({}), pack({ nutrition: { basis: '100g', values: values({ sugars: 40 }) } }), index);
    expect(JSON.stringify(c)).not.toMatch(/better|worse|winner|cheaper|healthier/i);
  });

  describe('warnings', () => {
    it('warns when the food types differ', () => {
      const c = comparePacks(pack({ foodType: 'instant noodles' }), pack({ foodType: 'biscuits' }), index);
      expect(c.warnings.join(' ')).toMatch(/different kinds of food/);
    });
    it('does not warn when the food type is the same or unknown', () => {
      expect(comparePacks(pack({ foodType: 'Biscuits' }), pack({ foodType: 'biscuits' }), index).warnings).toEqual([]);
      expect(comparePacks(pack({}), pack({ foodType: 'biscuits' }), index).warnings).toEqual([]);
    });
    it('warns when one is a drink and the other a food', () => {
      const drink = pack({ nutrition: { basis: '100ml', values: values({ sugars: 10 }) } });
      expect(comparePacks(drink, pack({}), index).warnings.join(' ')).toMatch(/drink/);
    });
  });

  describe('colours', () => {
    it('lists colours from the ingredients, found by code', () => {
      const c = comparePacks(pack({ text: 'Sugar, Colour (150d), Acidity Regulator (330)' }), pack({}), index);
      expect(c.colours.a.map((x) => x.code)).toEqual(['E150d']);
      expect(c.colours.b).toEqual([]);
    });
  });

  describe('main ingredient', () => {
    it('is the first item, ignoring brackets and the heading', () => {
      expect(firstIngredient('Ingredients: Refined Wheat Flour (Maida) (60%), Sugar')).toBe('Refined Wheat Flour');
      expect(firstIngredient('Sugar, Water')).toBe('Sugar');
    });
    it('is not split by a comma inside brackets', () => {
      expect(firstIngredient('Noodles (Wheat Flour, Palm Oil), Salt')).toBe('Noodles');
    });
    it('skips a section heading such as "Noodles:"', () => {
      expect(firstIngredient('Noodles: Refined Wheat Flour, Palm Oil. Masala: Spices')).toBe('Refined Wheat Flour');
    });
    it('is null for an empty list', () => {
      expect(firstIngredient('  ')).toBeNull();
    });
    it('says whether the two match', () => {
      const c = comparePacks(pack({ text: 'Sugar, Water' }), pack({ text: 'sugar, Milk' }), index);
      expect(c.mainIngredient).toEqual({ a: 'Sugar', b: 'sugar', same: true });
      const d = comparePacks(pack({ text: '' }), pack({}), index);
      expect(d.mainIngredient.same).toBeNull();
    });
  });
});

describe('formatGrams', () => {
  it('keeps different values looking different', () => {
    expect(formatGrams(11.5)).toBe('11.5 g');
    expect(formatGrams(12.0845)).toBe('12.1 g');
    expect(formatGrams(1.95)).toBe('1.95 g');
  });
  it('shows zero as zero and a tiny amount as under 0.01 g', () => {
    expect(formatGrams(0)).toBe('0 g');
    expect(formatGrams(0.001)).toBe('under 0.01 g');
  });
});
