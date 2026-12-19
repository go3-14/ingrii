import { describe, expect, it } from 'vitest';
import { parseNutrition } from './parse';

describe('parseNutrition', () => {
  it('reads a typical Indian table', () => {
    const r = parseNutrition(
      [
        'Nutritional Information per 100 g (approx)',
        'Energy (kcal) 536',
        'Protein (g) 7.0',
        'Carbohydrate (g) 53.4',
        'Total Sugars (g) 2.0',
        'Added Sugars (g) 1.2',
        'Total Fat (g) 32.7',
        'Saturated Fat (g) 14.4',
        'Trans Fat (g) 0.1',
        'Sodium (mg) 868',
      ].join('\n'),
    );
    expect(r).toEqual({
      basis: '100g',
      values: {
        energy: 536,
        protein: 7,
        carbohydrate: 53.4,
        sugars: 2,
        addedSugars: 1.2,
        fat: 32.7,
        saturatedFat: 14.4,
        transFat: 0.1,
        sodium: 868,
      },
    });
  });
  it('takes the per-100 column wherever it is printed', () => {
    expect(parseNutrition('Per 100 ml  Per serve\nSugars 13.7 g 34.3 g').values.sugars).toBe(13.7);
    expect(parseNutrition('Per serve  Per 100 ml\nSugars 34.3 g 13.7 g').values.sugars).toBe(13.7);
  });
  it('leaves missing rows null, never zero', () => {
    const r = parseNutrition('Per 100 g\nProtein 5 g\nTrans fat');
    expect(r.values.transFat).toBeNull();
    expect(r.values.sodium).toBeNull();
  });
  it('keeps a printed zero', () => {
    expect(parseNutrition('Per 100 g\nTrans Fat (g) 0').values.transFat).toBe(0);
  });
  it('does not read other fats as total fat', () => {
    const r = parseNutrition('Per 100 g\nMonounsaturated fat 9 g\nPolyunsaturated fat 4 g');
    expect(r.values.fat).toBeNull();
  });
  it('ignores percentages and kilojoules', () => {
    expect(parseNutrition('Energy 2243 kJ 536 kcal').values.energy).toBe(536);
    expect(parseNutrition('Sodium 868 mg 43%').values.sodium).toBe(868);
    expect(parseNutrition('Protein 14%').values.protein).toBeNull();
  });
  it('converts sodium printed in grams', () => {
    expect(parseNutrition('Sodium 0.5 g').values.sodium).toBe(500);
  });
  it('reads a label written as a sentence', () => {
    const r = parseNutrition(
      'Nutrients (per 100 g): Energy-377 kcal, Protein-11 g, Total Sugars-46 g of which Added Sugars-13.5 g,\nTotalFat-2g, Saturated Fat-<1.4g, Sodium-400 mg',
    );
    expect(r.values).toMatchObject({
      energy: 377,
      protein: 11,
      sugars: 46,
      addedSugars: 13.5,
      fat: 2,
      saturatedFat: 1.4,
      sodium: 400,
    });
  });
  it('blanks a number whose unit was probably read as a digit', () => {
    const r = parseNutrition('Per 100g\nProtein 6.4g\nTotal Fat 32.4g\nAdded Sugars 0.29');
    expect(r.values.fat).toBe(32.4);
    expect(r.values.addedSugars).toBeNull();
  });
  it('copes with a unit read as a digit in the label', () => {
    const r = parseNutrition('Per 100 g\nAdded Sugars (9) 32.3 10.7\nTotal Fat (0) 17');
    expect(r.values).toMatchObject({ addedSugars: 32.3, fat: 17 });
  });
  it('rejects numbers no label would print', () => {
    expect(parseNutrition('Per 100 ml\nProtein 09').values.protein).toBeNull();
  });
  it('blanks impossible values', () => {
    const r = parseNutrition('Per 100 g\nCarbohydrate (g) 10.9\nTotal Sugars (g) 98\nProtein (g) 640\nSodium (mg) 14');
    expect(r.values).toMatchObject({ carbohydrate: null, sugars: null, protein: null, sodium: 14 });
  });
  it('says nothing when the text is not a table', () => {
    const r = parseNutrition('Ingredients: sugar, palm oil, salt');
    expect(r.basis).toBeNull();
    expect(Object.values(r.values).every((v) => v === null)).toBe(true);
  });
});
