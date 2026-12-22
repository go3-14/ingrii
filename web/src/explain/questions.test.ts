import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '../analysis/profile';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { explain } from './explain';
import { applyAnswer, questionsFor } from './questions';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'));
const index = buildIndex(read('additives.json') as Dataset, read('additives-india.json') as IndiaDataset);
const entries = (text: string, avoid: string[] = []) => explain(text, index, { ...DEFAULT_PROFILE, avoid }, []).entries;

describe('did you mean', () => {
  const text = 'Sugar, Emulsifier (lecthin), Citrlc\nAcid, Karawan Extract';
  it('asks about near misses only', () => {
    expect(questionsFor(entries(text), index, []).map((q) => q.suggestion.name)).toEqual(['lecithin', 'citric acid']);
  });
  it('does not ask again about a name the person kept', () => {
    expect(questionsFor(entries(text), index, ['LECTHIN'])).toHaveLength(1);
  });
  it('flags the additive only once the person says yes', () => {
    const [q] = questionsFor(entries(text), index, []);
    const flagged = (t: string) => entries(t, ['E322']).some((e) => e.kind === 'additive' && e.flag.level === 'avoid');
    expect(flagged(text)).toBe(false);
    expect(flagged(applyAnswer(text, q))).toBe(true);
  });
  it('puts right a name split over two lines, and nothing else', () => {
    const q = questionsFor(entries(text), index, [])[1];
    expect(applyAnswer(text, q)).toBe('Sugar, Emulsifier (lecthin), citric acid, Karawan Extract');
    expect(applyAnswer('lecthins', { printed: 'lecthin', suggestion: { name: 'lecithin', code: 'E322' } })).toBe(
      'lecthins',
    );
  });
});
