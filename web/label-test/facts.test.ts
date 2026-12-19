import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nutritionFacts } from '../src/nutrition/facts';
import type { Answer } from './score';

const dir = new URL('./answers/', import.meta.url);
const answers = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Answer);

// A problem here means a typed-out answer is wrong, or the checks reject a real label.
describe('nutrition tables of real packs', () => {
  it.each(answers)('$code has no impossible or doubtful values', ({ nutrition }) => {
    expect(nutritionFacts(nutrition).problems).toEqual([]);
  });
});
