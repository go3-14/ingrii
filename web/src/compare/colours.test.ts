import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { US_COLOURS } from '../data/usColours';
import { findAdditives } from '../matcher/matcher';
import { coloursIn } from './colours';
import { comparePacks } from './compare';
import { EXAMPLE_PAIRS } from './pairs';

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
    for (const t of ['Beet Red 3%', 'Red 3.5 g', 'Red 40 g', 'Yellow 60', 'Blue 12', 'Red 30', 'Bored 3']) {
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
    expect(coloursIn('Sugar, Colour (Mystery Purple)', index)).toEqual({ found: [], unmatched: true });
    expect(coloursIn('Sugar, Salt', index)).toEqual({ found: [], unmatched: false });
  });
  it('finds the same dye on both sides of the orange drink example', () => {
    const pair = EXAMPLE_PAIRS.find((p) => p.id === 'example-orange-drink')!;
    const { colours } = comparePacks(pair.india, pair.abroad, index);
    expect(colours.a.map((c) => c.code)).toEqual(['E110']);
    expect(colours.b).toEqual(colours.a);
  });
});
