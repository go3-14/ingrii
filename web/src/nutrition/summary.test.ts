import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../state/samples';
import { findProblems } from './checks';
import { fromForm, parseAmount, toForm } from './form';
import { formatAmount, formatShare, formatSpoons, summarise } from './summary';
import { emptyValues, type NutritionReading } from './types';

const reading = (basis: NutritionReading['basis'], values: Partial<NutritionReading['values']>): NutritionReading => ({
  basis,
  values: { ...emptyValues(), ...values },
});
const rowOf = (s: ReturnType<typeof summarise>, key: string) => s?.rows.find((r) => r.key === key);

describe('summarise', () => {
  // 600 ml at 10.5 g: 63 g sugar, 15.75 teaspoons, 126% of 50 g.
  it('works out a whole bottle', () => {
    const s = summarise(reading('100ml', { sugars: 10.5, addedSugars: 10.5, sodium: 10 }), { packSize: 600 });
    expect(s?.scope).toBe('the whole pack (600 ml)');
    expect(rowOf(s, 'sugars')).toMatchObject({ amount: '63 g', detail: 'about 16 teaspoons', level: 'medium' });
    expect(rowOf(s, 'addedSugars')?.detail).toBe("126% of an adult's day");
  });
  // 70 g at 1100 mg sodium: 770 mg, 1.925 g salt, 39% of 2000 mg.
  it('turns sodium into salt', () => {
    const s = summarise(reading('100g', { sodium: 1100 }), { packSize: 70 });
    expect(rowOf(s, 'salt')).toMatchObject({
      amount: '1.9 g',
      detail: "about a quarter teaspoon, 39% of an adult's day",
      level: 'high',
    });
  });
  it('falls back to a serving, then to 100 g', () => {
    const r = reading('100g', { fat: 20 });
    expect(rowOf(summarise(r, { servingSize: 30 }), 'fat')?.amount).toBe('6 g');
    const s = summarise(r, {});
    expect(s?.scope).toBe('100 g');
    // A day's share of 100 g would mislead: nobody said 100 g is eaten.
    expect(rowOf(s, 'fat')).toMatchObject({ amount: '20 g', detail: null, level: 'high' });
  });
  it('does not guess the pack from a per-serving table without a serving size', () => {
    const s = summarise(reading('serving', { fat: 5 }), { packSize: 200 });
    expect(s?.scope).toBe('one serving');
    expect(rowOf(s, 'fat')).toMatchObject({ amount: '5 g', level: null });
  });
  it('keeps missing and impossible values out, and says why', () => {
    const s = summarise(reading('100g', { sugars: 50, carbohydrate: 20, fat: 0 }), {});
    expect(rowOf(s, 'sugars')?.amount).toBeNull();
    expect(rowOf(s, 'protein')?.amount).toBeNull();
    expect(rowOf(s, 'fat')?.amount).toBe('0 g');
    expect(s?.problems[0]).toContain("Total sugars can't be more than carbohydrate");
  });
  it('says nothing when the table does not say what it is for', () => {
    expect(summarise(reading(null, { fat: 5 }), {})).toBeNull();
  });
});

describe('formatting', () => {
  it('never rounds something down to nothing', () => {
    expect(formatAmount(0.02, 'g')).toBe('under 0.1 g');
    expect(formatAmount(0, 'g')).toBe('0 g');
    expect(formatShare(0.001)).toBe("under 1% of an adult's day");
  });
  it.each([
    [0, null],
    [0.1, 'less than a quarter teaspoon'],
    [0.3, 'about a quarter teaspoon'],
    [0.6, 'about half a teaspoon'],
    [1.1, 'about 1 teaspoon'],
    [2.6, 'about 2.5 teaspoons'],
  ])('%s teaspoons', (n, text) => expect(formatSpoons(n)).toBe(text));
});

describe('the form', () => {
  it('keeps blank as not listed and zero as zero', () => {
    expect(parseAmount(' ')).toBeNull();
    expect(parseAmount('0')).toBe(0);
    expect(parseAmount('.5')).toBe(0.5);
    for (const bad of ['5 g', '1,5', '-2', 'abc', '1.2.3']) expect(parseAmount(bad), bad).toBeUndefined();
  });
  it('gives back what it was given', () => {
    const r = reading('100g', { fat: 20, sodium: 0 });
    const out = fromForm(toForm(r, { packSize: 70, servingSize: null }));
    expect(out).toEqual({ reading: r, pack: { packSize: 70, servingSize: null }, invalid: [], needsBasis: false });
  });
  it('reports bad boxes and a missing basis', () => {
    const form = toForm(null, {});
    expect(fromForm(form)).toMatchObject({ reading: null, needsBasis: false });
    const out = fromForm({ ...form, values: { ...form.values, fat: '3', sugars: 'lots' }, packSize: '70g' });
    expect(out.invalid).toEqual(['sugars', 'packSize']);
    expect(out.needsBasis).toBe(true);
  });
});

it('has sample packs whose numbers hold together', () => {
  for (const s of SAMPLES) expect(s.nutrition && findProblems(s.nutrition), s.title).toEqual([]);
});
