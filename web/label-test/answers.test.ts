import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NUTRIENTS } from '../src/nutrition/types';
import type { Answer } from './score';

const dir = new URL('./answers/', import.meta.url);
const packs = JSON.parse(readFileSync(new URL('./packs.json', import.meta.url), 'utf8')) as { code: string }[];
const answers = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, answer: JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Answer }));

describe('answers', () => {
  it('has one for every pack', () => {
    expect(answers.map((a) => a.answer.code).sort()).toEqual(packs.map((p) => p.code).sort());
  });
  it.each(answers)('$file is well formed and possible', ({ file, answer: a }) => {
    expect(file).toBe(`${a.code}.json`);
    expect(['draft', 'checked']).toContain(a.status);
    const codes = a.additiveCodes ?? [];
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^E\d{3,4}[a-z]?$/);
    expect(['100g', '100ml', 'serving', null]).toContain(a.nutrition.basis);
    const v = a.nutrition.values;
    expect(Object.keys(v).sort()).toEqual([...NUTRIENTS].sort());
    for (const n of NUTRIENTS) expect(v[n] === null || (typeof v[n] === 'number' && v[n] >= 0), n).toBe(true);
    const atMost = (part: number | null, whole: number | null) => part === null || whole === null || part <= whole;
    expect(atMost(v.sugars, v.carbohydrate), 'sugars <= carbohydrate').toBe(true);
    expect(atMost(v.addedSugars, v.sugars), 'added <= total sugars').toBe(true);
    expect(atMost(v.saturatedFat, v.fat), 'saturated <= total fat').toBe(true);
  });
});
