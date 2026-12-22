import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { US_COLOURS } from '../data/usColours';
import { findAdditives } from '../matcher/matcher';
import { coloursIn } from './colours';
import { comparePacks } from './compare';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'));
const index = buildIndex(read('additives.json') as Dataset, read('additives-india.json') as IndiaDataset);
const codes = (text: string) => coloursIn(text, index).found.map((c) => c.code);

describe('US colour names', () => {
  it.each(US_COLOURS)('$name is $code, with or without "FD&C" and "No."', ({ name, code }) => {
    const [colour, n] = name.split(' ');
    for (const t of [name, name.toUpperCase(), `FD&C ${colour} No. ${n}`, `${colour} #${n}`, `${name} Lake`]) {
      expect(codes(`Sugar, ${t}, Salt`), t).toEqual([code]);
    }
  });
  it('reads a US list', () => {
    expect(codes('Sugar, Artificial Colors (Red 40, Yellow 5, Yellow 6, Blue 1).')).toEqual([
      'E129',
      'E102',
      'E110',
      'E133',
    ]);
  });
  it('does not take an amount or another number for a colour', () => {
    for (const t of ['Bright Red 3%', 'Red 3.5 g', 'Red 40 g', 'Yellow 60', 'Blue 12', 'Red 30', 'Bored 3']) {
      expect(findAdditives(t, index).matches, t).toEqual([]);
    }
  });
});

describe('coloursIn', () => {
  it('counts what the label itself calls a colour, even when not seen on an Indian pack before', () => {
    expect(codes('Sugar, Colour (133)')).toEqual(['E133']);
    expect(codes('Sugar, Colours: 102, INS 133 & 127, Salt')).toEqual(['E102', 'E133', 'E127']);
    expect(codes('Sugar, Permitted Synthetic Food Colour(s) (INS 143)')).toEqual(['E143']);
  });
  it('does not count an additive with another job', () => {
    expect(codes('Colour (143), Acidity Regulator (330)')).toEqual(['E143']);
    expect(codes('Colour: 143, Preservative (211), Emulsifier 322')).toEqual(['E143']);
  });
  it('says when a colour is mentioned but not matched, instead of none', () => {
    expect(coloursIn('Sugar, Contains added colour', index)).toEqual({ found: [], named: [], unmatched: true });
    expect(coloursIn('Sugar, Salt', index)).toEqual({ found: [], named: [], unmatched: false });
  });

  const named = (text: string) => coloursIn(text, index).named;
  it('keeps colours written only as words, as printed, without a code', () => {
    expect(named('Sugar, Caramel Color, Salt')).toEqual(['Caramel Color']);
    expect(named('Sugar, Colour (Caramel IV), Salt')).toEqual(['Caramel IV']);
    expect(named('Wheat, Natural Colour (Safflower), Sugar')).toEqual(['Safflower']);
    expect(named('Contains Added Natural Colours (Caramel)')).toEqual(['Caramel']);
    expect(named('Sugar, Colour: Spirulina Extract, Salt')).toEqual(['Spirulina Extract']);
    expect(named('Rice, Turmeric (for colour), Salt')).toEqual(['Turmeric']);
    expect(named('Sugar, Colour (Mystery Purple)')).toEqual(['Mystery Purple']);
    expect(coloursIn('Sugar, Caramel Color', index).unmatched).toBe(false);
  });

  it('counts a matched additive the label calls a colour after its name', () => {
    expect(codes('Sugar, Annatto (color), Salt')).toEqual(['E160b']);
    expect(codes('Sugar, Titanium dioxide (colour)')).toEqual(['E171']);
    expect(named('Sugar, Annatto (color), Salt')).toEqual([]);
  });

  it('gives a code to colours whose names we hold', () => {
    expect(codes('Wheat, Natural Colour (Beta-Carotene), Sugar')).toEqual(['E160a']);
    expect(codes('Sugar, Colour: Paprika Extract, Salt')).toEqual(['E160c']);
  });

  it('does not list a matched colour again as a name', () => {
    expect(named('Sugar, Colours (Curcumin, Spirulina Extract)')).toEqual(['Spirulina Extract']);
    expect(named('Sugar, Artificial Colors (Red 40, Yellow 5)')).toEqual([]);
    expect(named('Sugar, Colour (150d)')).toEqual([]);
  });

  it('does not take other words for colours', () => {
    expect(named('Sugar, Salt, Contains added colour. Colour may vary.')).toEqual([]);
    expect(named('Sugar, Salt, Spices (Chilli, Coriander)')).toEqual([]);
  });
  it('finds the same dye under its Indian and US names', () => {
    const pack = (text: string) => ({ name: 'Orange drink', text, nutrition: null, pack: {} });
    const { colours } = comparePacks(
      pack('Carbonated Water, Sugar, Acidity Regulator (330), Preservative (211), Colour (110).'),
      pack('Carbonated Water, High Fructose Corn Syrup, Citric Acid, Sodium Benzoate, Yellow 6.'),
      index,
    );
    expect(colours.a.map((c) => c.code)).toEqual(['E110']);
    expect(colours.b).toEqual(colours.a);
  });
});
