import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../state/samples';
import { plainAnswer } from './answer';
import { defaultPortion, summarise } from './summary';
import { TERMS, onThisPack } from './terms';
import { emptyValues, type NutritionReading } from './types';

const reading = (basis: NutritionReading['basis'], values: Partial<NutritionReading['values']>): NutritionReading => ({
  basis,
  values: { ...emptyValues(), ...values },
});
const [noodles, biscuits, cola] = SAMPLES;

describe('the plain answer', () => {
  // 600 ml at 10.5 g: 63 g, 63 / 4 = 15.75 teaspoons, 63 / 50 = 126%.
  it('leads with the sugar in a whole bottle', () => {
    expect(plainAnswer(cola.nutrition!, cola.pack)).toEqual({
      title: 'About 16 teaspoons of sugar',
      lines: ['63 g in the whole pack (600 ml).', 'More than the daily amount of added sugar for an adult (126%).'],
      also: [],
      missing: [],
    });
  });
  // 70 g at 1100 mg sodium: 1.925 g salt, 770 / 2000 = 39%. Saturated fat 5.6 g, 5.6 / 22 = 25%.
  it('leads with salt when that is the largest part of a day', () => {
    expect(plainAnswer(noodles.nutrition!, noodles.pack)).toMatchObject({
      title: '39% of an adult’s daily salt',
      lines: ['1.9 g in the whole pack (70 g), about a quarter teaspoon.'],
      also: ["Saturated fat: 5.6 g, 25% of an adult's day"],
    });
  });
  // 50 ml at 10.5 g: 5.25 g, 1.3 teaspoons, 10.5% of a day.
  it('follows the amount the person types', () => {
    const a = plainAnswer(cola.nutrition!, cola.pack, 50);
    expect(a?.title).toBe('About 1.5 teaspoons of sugar');
    expect(a?.lines[0]).toBe('5.3 g in 50 ml.');
  });
  // Butter: 48 g in 100 g, so 24 g in 50 g, and 24 / 22 = 109%.
  it('says when fat is over a whole day', () => {
    expect(plainAnswer(reading('100g', { fat: 80, saturatedFat: 48 }), {}, 50)).toMatchObject({
      title: 'More than an adult’s daily saturated fat',
      lines: ['24 g in 50 g.', 'That is 109% of FSSAI’s daily amount.'],
    });
  });
  it('gives no share of a day for plain 100 g', () => {
    const a = plainAnswer(noodles.nutrition!, noodles.pack, '100')!;
    expect([a.title, ...a.lines, ...a.also].join(' ')).not.toMatch(/%|day/);
  });
  it('says when the sugar was not added, or the label does not say', () => {
    const juice = (addedSugars: number | null) =>
      plainAnswer(reading('100ml', { sugars: 10, addedSugars, fat: 0 }), { packSize: 200 })!;
    expect(juice(0).lines[1]).toBe('The label lists no added sugar, so this comes with the ingredients.');
    expect(juice(null).lines[1]).toBe('The label does not say how much of it was added.');
  });
  it('names what it has no number for, but not a blank FSSAI allows', () => {
    const a = (fat: number | null) => plainAnswer(reading('100g', { sugars: 30, fat }), { packSize: 50 })!;
    expect(a(20).missing).toEqual(['salt', 'saturated fat']);
    expect(a(0.4).missing).toEqual(['salt']);
    expect(a(null).missing).toEqual(['salt', 'saturated fat']);
  });
  it('leaves out an impossible value and says so', () => {
    const a = plainAnswer(reading('100g', { sugars: 50, carbohydrate: 20, sodium: 500 }), { packSize: 50 })!;
    expect(a.title).toMatch(/daily salt$/);
    expect(a.missing).toContain('sugar');
  });
  it('does not pick a leader when everything is small', () => {
    const oats = reading('100g', { sugars: 1.8, addedSugars: 0, fat: 9.5, saturatedFat: 1.9, sodium: 9.5 });
    expect(plainAnswer(oats, { packSize: 1000, servingSize: 40 })).toMatchObject({
      title: 'Under 5% of an adult’s day',
      lines: ['For saturated fat, added sugar and salt, in one serving (40 g).'],
    });
    const water = reading('100ml', { sugars: 0, sodium: 0, saturatedFat: 0 });
    expect(plainAnswer(water, { packSize: 500 })?.title).toBe('0 g of sugar, salt and saturated fat');
  });
  it('says nothing without a table it can use', () => {
    expect(plainAnswer(reading(null, { sugars: 5 }), {})).toBeNull();
    expect(plainAnswer(reading('100g', {}), { packSize: 50 })).toBeNull();
  });
  it('never judges, on any typed-out pack', () => {
    for (const f of readdirSync('label-test/answers')) {
      const { nutrition } = JSON.parse(readFileSync(`label-test/answers/${f}`, 'utf8'));
      if (!nutrition) continue;
      for (const p of ['100', 50] as const) {
        const text = JSON.stringify(plainAnswer(nutrition, {}, p));
        expect(text, f).not.toMatch(/healthy|safe|danger|bad|good|too much|avoid|NaN|undefined/i);
      }
    }
  });
});

describe('the portion shown first', () => {
  const r = reading('100g', { fat: 1 });
  it.each([
    [{ packSize: 70 }, 'pack'],
    [{ packSize: 120, servingSize: 30 }, 'serving'],
    [{ packSize: 90, servingSize: 30 }, 'pack'],
    [{ packSize: 900 }, '100'],
    [{ servingSize: 30 }, 'serving'],
    [{}, '100'],
  ])('%o: %s', (pack, portion) => expect(defaultPortion(r, pack)).toBe(portion));
  it('keeps a 600 ml bottle whole', () => {
    expect(defaultPortion(reading('100ml', { sugars: 1 }), { packSize: 600 })).toBe('pack');
  });
  it('cannot give a typed amount when the serving size is unknown', () => {
    expect(summarise(reading('serving', { fat: 5 }), {}, 50)?.scope).toBe('one serving');
  });
});

describe('a row explained on this pack', () => {
  it('shows how the parts fit together', () => {
    const say = (key: string) => onThisPack(key, biscuits.nutrition!, biscuits.pack, '100');
    expect(say('addedSugars')).toEqual(['35 g of the 36 g of sugar in 100 g was added.']);
    expect(say('saturatedFat')[0]).toBe('9.5 g of the 20 g of fat in 100 g is saturated.');
    expect(say('sugars')).toEqual([
      'It has 36 g in 100 g. For a food, the UK calls more than 22.5 g high, and 5 g or less low.',
    ]);
  });
  it('shows the salt sum and the daily amount', () => {
    expect(onThisPack('salt', noodles.nutrition!, noodles.pack).slice(0, 2)).toEqual([
      'The whole pack (70 g) has 770 mg of sodium. Multiply by 2.5 and divide by 1000: 1.9 g of salt.',
      "FSSAI’s daily amount for an adult is 2000 mg of sodium. This is 39% of an adult's day.",
    ]);
  });
  it('gives the reason when only the serving is high', () => {
    const r = reading('100ml', { sugars: 10 });
    expect(onThisPack('sugars', r, { servingSize: 300 })).toEqual([
      'One serving has 30 g. For a big serving, the UK calls more than 13.5 g high.',
    ]);
  });
  it('says nothing about a value the label does not give', () => {
    for (const key of Object.keys(TERMS)) expect(onThisPack(key, reading('100g', { protein: 5 }), {})).toEqual([]);
  });
});
