import { describe, expect, it } from 'vitest';
import { findProblems } from './checks';
import { nutritionFacts } from './facts';
import { emptyValues, type NutritionReading, type NutritionValues } from './types';

const reading = (basis: NutritionReading['basis'], values: Partial<NutritionValues>): NutritionReading => ({
  basis,
  values: { ...emptyValues(), ...values },
});

describe('amounts', () => {
  // Worked out by hand: a 70 g pack in 35 g servings.
  const facts = nutritionFacts(
    reading('100g', { energy: 400, sugars: 20, addedSugars: 10, fat: 10, saturatedFat: 4.4, sodium: 800 }),
    { servingSize: 35, packSize: 70 },
  );
  it('converts to a serving and the whole pack', () => {
    expect(facts.perServing.energy).toBeCloseTo(140);
    expect(facts.perPack.energy).toBeCloseTo(280);
    expect(facts.perPack.sugars).toBeCloseTo(14);
  });
  it('works out salt from sodium', () => {
    expect(facts.per100.salt).toBeCloseTo(2);
    expect(facts.perPack.salt).toBeCloseTo(1.4);
  });
  it('gives the share of daily amounts', () => {
    expect(facts.dailyShare.perPack.energy).toBeCloseTo(0.14); // 280 of 2000
    expect(facts.dailyShare.perPack.addedSugars).toBeCloseTo(0.14); // 7 of 50
    expect(facts.dailyShare.perPack.saturatedFat).toBeCloseTo(0.14); // 3.08 of 22
    expect(facts.dailyShare.perServing.sodium).toBeCloseTo(0.14); // 280 of 2000
  });
  it('gives teaspoons', () => {
    expect(facts.teaspoons.perPack.sugars).toBeCloseTo(3.5); // 14 g
    expect(facts.teaspoons.perPack.salt).toBeCloseTo(0.2333, 3); // 1.4 g
  });
});

describe('a table that is only per serving', () => {
  const table = reading('serving', { sugars: 18, sodium: 90 });
  it('is converted when the serving size is known', () => {
    const f = nutritionFacts(table, { servingSize: 180, packSize: 360, kind: 'drink' });
    expect(f.per100.sugars).toBeCloseTo(10);
    expect(f.perPack.sugars).toBeCloseTo(36);
  });
  it('is left alone when it is not', () => {
    const f = nutritionFacts(table, { packSize: 360, kind: 'drink' });
    expect(f.perServing.sugars).toBe(18);
    expect(f.per100.sugars).toBeNull();
    expect(f.perPack.sugars).toBeNull();
    expect(f.levels.sugars).toBeNull();
  });
});

describe('missing values', () => {
  it('stay null everywhere, never zero', () => {
    const f = nutritionFacts(reading('100g', { sugars: 5 }), { servingSize: 20, packSize: 100 });
    expect(f.perPack.sodium).toBeNull();
    expect(f.perPack.salt).toBeNull();
    expect(f.dailyShare.perPack.addedSugars).toBeNull();
    expect(f.levels.salt).toBeNull();
  });
  it('keeps a printed zero', () => {
    const f = nutritionFacts(reading('100g', { transFat: 0, sodium: 0 }), { packSize: 50 });
    expect(f.dailyShare.perPack.transFat).toBe(0);
    expect(f.levels.salt).toBe('low');
  });
  it('works nothing out when the label does not say what the values are for', () => {
    const f = nutritionFacts(reading(null, { sugars: 30 }), { servingSize: 20, packSize: 100, kind: 'food' });
    expect([f.per100.sugars, f.perServing.sugars, f.perPack.sugars, f.levels.sugars]).toEqual([null, null, null, null]);
  });
  it('ignores a size of zero', () => {
    expect(nutritionFacts(reading('100g', { fat: 5 }), { packSize: 0 }).perPack.fat).toBeNull();
  });
});

describe('levels', () => {
  const sugar = (basis: '100g' | '100ml', sugars: number, servingSize?: number) =>
    nutritionFacts(reading(basis, { sugars }), { servingSize }).levels.sugars;
  it('are exact at the limits for food', () => {
    expect([5, 5.1, 22.5, 22.6].map((s) => sugar('100g', s))).toEqual(['low', 'medium', 'medium', 'high']);
  });
  it('are stricter for drinks', () => {
    expect([2.5, 2.6, 11.25, 11.3].map((s) => sugar('100ml', s))).toEqual(['low', 'medium', 'medium', 'high']);
  });
  it('are high for a big serving with a lot in it', () => {
    expect(sugar('100ml', 10, 200)).toBe('high'); // 20 g in the serving
    expect(sugar('100ml', 10, 150)).toBe('medium'); // not above 150 ml
  });
  it('uses salt, not sodium', () => {
    expect(nutritionFacts(reading('100g', { sodium: 600 })).levels.salt).toBe('medium'); // 1.5 g
    expect(nutritionFacts(reading('100g', { sodium: 610 })).levels.salt).toBe('high');
  });
});

describe('values that cannot be true', () => {
  it('are left out and explained', () => {
    const f = nutritionFacts(reading('100g', { carbohydrate: 10, sugars: 60, fat: 5 }), { packSize: 100 });
    expect(f.perPack.sugars).toBeNull();
    expect(f.levels.sugars).toBeNull();
    expect(f.perPack.fat).toBe(5);
    expect(f.problems).toEqual([{ kind: 'part-above-whole', nutrients: ['sugars', 'carbohydrate'] }]);
  });
  it.each([
    ['more than 100 g in 100 g', reading('100g', { protein: 640 }), 'too-large'],
    [
      'saturated and trans fat above total fat',
      reading('100g', { fat: 10, saturatedFat: 8, transFat: 4 }),
      'part-above-whole',
    ],
    ['added sugars above carbohydrate', reading('100g', { carbohydrate: 10, addedSugars: 20 }), 'part-above-whole'],
    ['more than 100 g in total', reading('100g', { protein: 30, carbohydrate: 60, fat: 30 }), 'total-above-100'],
    ['energy too low for the carbohydrate alone', reading('100g', { energy: 28, carbohydrate: 79 }), 'energy-mismatch'],
    ['energy far off', reading('100g', { energy: 50, protein: 10, carbohydrate: 60, fat: 20 }), 'energy-mismatch'],
  ])('finds %s', (_, r, kind) => {
    expect(findProblems(r).map((p) => p.kind)).toEqual([kind]);
  });
  it('keeps the values when only the energy looks off', () => {
    const f = nutritionFacts(reading('100g', { energy: 50, protein: 10, carbohydrate: 60, fat: 20 }));
    expect(f.per100.energy).toBe(50);
  });
  it('allows for rounding and large servings', () => {
    expect(findProblems(reading('100g', { fat: 10, saturatedFat: 10.4 }))).toEqual([]);
    expect(findProblems(reading('serving', { carbohydrate: 120 }))).toEqual([]);
  });
});
