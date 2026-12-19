import { describe, expect, it } from 'vitest';
import { emptyValues } from '../src/nutrition/types';
import { accuracy, ingredientNames, scoreReading, type Answer } from './score';

const answer: Answer = {
  code: '1',
  status: 'checked',
  ingredientsText: 'Ingredients: Potato, Edible Vegetable Oil (Palmolein), Salt 2%, Flavour Enhancers (627, 631)',
  additiveCodes: ['E627', 'E631'],
  nutrition: { basis: '100g', values: { ...emptyValues(), energy: 536, sugars: 2, sodium: 868 } },
};

describe('scoreReading', () => {
  it('gives full marks to an exact reading', () => {
    const s = scoreReading(answer, answer);
    for (const t of [s.nutrition, s.codes, s.names]) {
      expect(accuracy(t)).toBe(1);
      expect(t.invented).toBe(0);
    }
  });
  it('separates wrong, missed and invented', () => {
    const s = scoreReading(answer, {
      ingredientsText: 'Potato, Edible Vegetable Oil (Palmolen), Chicken',
      additiveCodes: ['E627', 'E102'],
      nutrition: { basis: '100g', values: { ...emptyValues(), energy: 586, sugars: 2, protein: 7 } },
    });
    expect(s.nutrition).toEqual({ right: 1, wrong: 1, missed: 1, invented: 1 });
    expect(s.codes).toEqual({ right: 1, wrong: 0, missed: 1, invented: 1 });
    expect(s.names).toEqual({ right: 3, wrong: 0, missed: 2, invented: 1 });
  });
});

describe('ingredientNames', () => {
  it('drops codes, percentages and the heading', () => {
    expect(ingredientNames('INGREDIENTS: Salt 2%, Emulsifier (INS 322)')).toEqual(['salt', 'emulsifier']);
  });
});
