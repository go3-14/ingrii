import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aliasesOf, buildIndex } from './index';
import type { Dataset } from './types';

const dataset = JSON.parse(
  readFileSync(new URL('../../public/data/additives.json', import.meta.url), 'utf8'),
) as Dataset;

describe('additives.json', () => {
  it('has the expected shape', () => {
    expect(dataset.version).toBeTruthy();
    expect(dataset.source).toBeTruthy();
    expect(dataset.additives.length).toBe(588);
  });
  it('has unique ids and normalised codes', () => {
    expect(new Set(dataset.additives.map((a) => a.id)).size).toBe(dataset.additives.length);
    for (const a of dataset.additives) expect(a.code, a.id).toMatch(/^E\d{3,4}[a-z]?$/);
  });
  it('uses only known halal values', () => {
    for (const a of dataset.additives) expect([null, 'halal', 'doubtful', 'not-halal'], a.id).toContain(a.halal);
  });
  it('never has empty strings: missing data is null', () => {
    for (const a of dataset.additives)
      for (const k of ['info', 'type', 'risk', 'bannedIn'] as const) expect(a[k], `${a.id}.${k}`).not.toBe('');
  });
  it('flags every record that shares a code', () => {
    const count = new Map<string, number>();
    for (const a of dataset.additives) count.set(a.code, (count.get(a.code) ?? 0) + 1);
    for (const a of dataset.additives) {
      expect(a.issues.includes('duplicate-code'), a.id).toBe((count.get(a.code) ?? 0) > 1);
    }
  });
});

describe('buildIndex', () => {
  const index = buildIndex(dataset);
  it('keeps the first record of a duplicated code', () => {
    const first = dataset.additives.find((a) => a.code === 'E407a');
    expect(index.byCode.get('E407a')).toBe(first);
  });
  it('indexes every code', () => {
    expect(index.byCode.size).toBe(new Set(dataset.additives.map((a) => a.code)).size);
  });
});

describe('aliasesOf', () => {
  it('leaves out turmeric, which is nearly always the spice on a label', () => {
    expect(aliasesOf('Curcumin / Turmeric')).toEqual(['curcumin']);
  });
  it('splits names on slashes, commas and brackets', () => {
    expect(aliasesOf('Curcumin / Diferuloylmethane')).toEqual(['curcumin', 'diferuloylmethane']);
    expect(aliasesOf('Riboflavin (Vitamin B2)')).toEqual(['riboflavin', 'vitamin b2']);
  });
  it('drops short and generic aliases', () => {
    expect(aliasesOf('Gold')).toEqual([]);
    expect(aliasesOf('Alpha, Beta, Gamma Carotene')).toEqual(['gamma carotene']);
  });
});
