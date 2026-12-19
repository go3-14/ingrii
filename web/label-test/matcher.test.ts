import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../src/data/index';
import type { Dataset } from '../src/data/types';
import { findAdditives } from '../src/matcher/matcher';
import type { Answer } from './score';

const index = buildIndex(
  JSON.parse(readFileSync(new URL('../public/data/additives.json', import.meta.url), 'utf8')) as Dataset,
);
const dir = new URL('./answers/', import.meta.url);
const packs = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Answer)
  .flatMap((a) =>
    a.ingredientsText && a.additiveCodes ? [{ code: a.code, text: a.ingredientsText, want: a.additiveCodes }] : [],
  );

// This checks the matcher on typed-out text, so a miss here is the matcher's fault, not the photo reader's.
describe('codes printed on real packs', () => {
  it.each(packs)('$code', ({ text, want }) => {
    const { matches, unknownCodes } = findAdditives(text, index);
    const found = new Set([...matches.filter((m) => m.via === 'code').map((m) => m.additive.code), ...unknownCodes]);
    expect([...found].sort()).toEqual([...want].sort());
  });
});
