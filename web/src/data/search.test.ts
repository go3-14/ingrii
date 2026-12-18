import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from './index';
import { searchAdditives } from './search';
import type { Dataset } from './types';

const index = buildIndex(
  JSON.parse(readFileSync(new URL('../../public/data/additives.json', import.meta.url), 'utf8')) as Dataset,
);
const codes = (q: string, n = 30) => searchAdditives(index, q, n).map((a) => a.code);

describe('searchAdditives', () => {
  it('returns nothing for an empty query', () => {
    expect(codes('  ')).toEqual([]);
  });
  it.each(['E102', 'e102', 'E 102', 'INS 102', 'ins-102', '102'])('finds a code typed as "%s" first', (q) => {
    expect(codes(q)[0]).toBe('E102');
  });
  it('lists codes that start with a partial code, in order, exact match first', () => {
    const r = codes('E10');
    expect(r[0]).not.toBe(undefined);
    expect(r.every((c) => c.startsWith('E10'))).toBe(true);
    expect(codes('E100').slice(0, 2)).toEqual(['E100', 'E1000']);
  });
  it('finds by name, case-insensitively, names that start with the text first', () => {
    const r = searchAdditives(index, 'citric');
    expect(r[0].code).toBe('E330');
    expect(r.every((a) => a.name.toLowerCase().includes('citric'))).toBe(true);
  });
  it('lists a duplicated code only once', () => {
    const r = codes('E407');
    expect(new Set(r).size).toBe(r.length);
  });
  it('respects the limit', () => {
    expect(codes('E', 5).length).toBeLessThanOrEqual(5);
    expect(codes('acid', 3).length).toBeLessThanOrEqual(3);
  });
});
