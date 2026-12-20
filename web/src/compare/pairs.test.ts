import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { Dataset } from '../data/types';
import { comparePacks } from './compare';
import { ALL_PAIRS, CHECKED_PAIRS, EXAMPLE_PAIRS, matchLabel, pairFor, pairProblems, type ProductPair } from './pairs';

const index = buildIndex({ version: 't', source: 't', additives: [] } as unknown as Dataset);

describe('pairs data', () => {
  it('has complete pairs: names, countries and dates, and photos for every real pair', () => {
    for (const p of ALL_PAIRS) expect(pairProblems(p), p.id).toEqual([]);
  });
  it('has unique ids', () => {
    const ids = ALL_PAIRS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('keeps examples out of the checked list, and marks them', () => {
    expect(CHECKED_PAIRS.every((p) => !p.example)).toBe(true);
    expect(EXAMPLE_PAIRS.every((p) => p.example && p.india.brand.includes('made up'))).toBe(true);
  });
  it('compares every pair without making up values', () => {
    for (const p of ALL_PAIRS) {
      const c = comparePacks(p.india, p.abroad, index);
      expect(c.rows.length, p.id).toBe(4);
    }
  });
});

describe('pairProblems', () => {
  const real = (over: Partial<ProductPair['india']> = {}): ProductPair => ({
    ...EXAMPLE_PAIRS[0],
    id: 'x',
    example: false,
    india: { ...EXAMPLE_PAIRS[0].india, photos: ['https://example.org/a.jpg'], ...over },
    abroad: { ...EXAMPLE_PAIRS[0].abroad, photos: ['https://example.org/b.jpg'] },
  });
  it('accepts a complete real pair', () => {
    expect(pairProblems(real())).toEqual([]);
  });
  it('wants photos, a country and a date on a real pair', () => {
    expect(pairProblems(real({ photos: [] }))).toContain('india: no photos');
    expect(pairProblems(real({ country: ' ' }))).toContain('india: no country');
    expect(pairProblems(real({ checkedOn: 'yesterday' }))).toContain('india: no date');
  });
  it('rejects a photo link that is not https', () => {
    expect(pairProblems(real({ photos: ['http://example.org/a.jpg'] }))).toContain('india: photo link is not https');
  });
  it('rejects two packs from the same country', () => {
    const p = real();
    p.abroad = { ...p.abroad, country: 'india' };
    expect(pairProblems(p)).toContain('both packs are from the same country');
  });
});

describe('matchLabel', () => {
  it('never calls a made-up pair confirmed', () => {
    for (const p of EXAMPLE_PAIRS) {
      expect(matchLabel(p)).toMatch(/made up/);
      expect(matchLabel(p)).not.toMatch(/confirmed/);
    }
  });
  it('says whether a real pair is confirmed', () => {
    const real = { ...EXAMPLE_PAIRS[0], example: false };
    expect(matchLabel({ ...real, match: 'same' })).toBe('Same product, confirmed.');
    expect(matchLabel({ ...real, match: 'closest' })).toMatch(/not confirmed/);
  });
});

describe('pairFor', () => {
  it('finds a pair from either pack name, ignoring case and brackets', () => {
    expect(pairFor('crunchy corn sticks')?.id).toBe('example-corn-sticks');
    expect(pairFor('Fizzy orange drink (US)')?.id).toBe('example-orange-drink');
  });
  it('finds nothing for an unknown or empty name', () => {
    expect(pairFor('Masala noodles')).toBeUndefined();
    expect(pairFor('')).toBeUndefined();
  });
});
