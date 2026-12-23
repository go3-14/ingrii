import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findProblems } from './checks';
import { doubtsIn } from './doubts';
import { findNutrition } from './parse';

/** Each line is one part, with how sure the reader was. */
const check = (lines: [string, number][]) => {
  const read = {
    text: lines.map(([text]) => text).join('\n'),
    parts: lines.map(([text, confidence]) => ({ text, confidence })),
  };
  const found = findNutrition(read.text);
  return { values: found.reading.values, ...doubtsIn(found, read) };
};

describe('doubtsIn', () => {
  it('marks a number the reader was not sure of, and only that one', () => {
    const d = check([
      ['Per 100 g', 0.99],
      ['Protein 6.5 g', 0.97],
      ['Sodium 70 mg', 0.56],
    ]);
    expect(d.unsure).toEqual(['sodium']);
    expect(d.unread).toEqual([]);
  });
  it('goes by the part the number is in, not the name', () => {
    const read = {
      text: 'Protein (9) 6.5 1%',
      parts: [
        { text: 'Protein (9)', confidence: 0.99 },
        { text: '6.5', confidence: 0.4 },
        { text: '1%', confidence: 0.99 },
      ],
    };
    const found = findNutrition(read.text);
    expect(found.reading.values.protein).toBe(6.5);
    expect(doubtsIn(found, read).unsure).toEqual(['protein']);
  });
  it('tells the same number apart in two places', () => {
    const d = check([
      ['Protein 5 g', 0.5],
      ['Total fat 5 g', 0.99],
    ]);
    expect(d.unsure).toEqual(['protein']);
  });
  // From a real KitKat pack: 47.4 and 4.6, read with no gap.
  it('leaves two numbers run together blank and says they were not read', () => {
    const d = check([
      ['Per 100g Per serve', 0.95],
      ['Carbohydrate (g) 47.44.6 2%', 0.95],
      ['Sodium (mg) 97.49.4 0%', 0.95],
    ]);
    expect(d.values.carbohydrate).toBeNull();
    expect(d.values.sodium).toBeNull();
    expect(d.unread).toEqual(['carbohydrate', 'sodium']);
  });
  it('does not call something unread when the label does not name it', () => {
    expect(check([['Protein 5 g', 0.99]]).unread).toEqual([]);
  });
});

it('finds nothing wrong with the energy of any typed-out pack', () => {
  for (const f of readdirSync('label-test/answers')) {
    const { nutrition } = JSON.parse(readFileSync(`label-test/answers/${f}`, 'utf8'));
    // Also with one missing, as after a reading that lost it.
    for (const lost of ['protein', 'carbohydrate', 'fat'] as const) {
      const reading = { ...nutrition, values: { ...nutrition.values, [lost]: null } };
      expect(
        findProblems(reading).filter((p) => p.kind === 'energy-mismatch'),
        `${f} without ${lost}`,
      ).toEqual([]);
    }
  }
});
