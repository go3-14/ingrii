import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { wordById } from '../data/words';
import { findAdditives } from '../matcher/matcher';
import { PAIRS, pairFor, pairProblems, type ProductPair } from './pairs';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'));
const index = buildIndex(read('additives.json') as Dataset, read('additives-india.json') as IndiaDataset);

describe('pairs data', () => {
  it.each(PAIRS)('$id is complete, and every difference quotes its label', (p) => {
    expect(pairProblems(p)).toEqual([]);
  });
  it('has unique ids', () => {
    expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length);
  });
  it.each(PAIRS)('$id links only to ingredients we explain', (p) => {
    for (const { id } of p.differences.flatMap((d) => d.more)) {
      expect(index.byCode.has(id) || Boolean(wordById(id)), id).toBe(true);
    }
  });
  it.each(PAIRS)('$id names no winner and does not say a food is safe or harmful', (p) => {
    const said = [
      p.headline,
      ...p.alike,
      ...p.differences.flatMap((d) => [d.topic, d.india.say, d.abroad.say]),
      ...p.toCheck,
    ].join(' ');
    expect(said).not.toMatch(
      /\b(?:better|worse|best|worst|cheap\w*|quality|toxic|safe\w*|danger\w*|harm\w*|health\w*)\b/i,
    );
  });
  it('says "none listed" only when the label has no such words', () => {
    const words: Record<string, RegExp> = {
      'Orange juice': /juice/i,
      Sweeteners: /sweetener/i,
      Antioxidants: /antioxidant/i,
      Antioxidant: /antioxidant/i,
      Preservative: /preservative/i,
      'Palm oil': /palm/i,
    };
    for (const p of PAIRS)
      for (const d of p.differences)
        for (const side of ['india', 'abroad'] as const) {
          if (d[side].printed !== null) continue;
          expect(d[side].say).toBe('None listed');
          expect(words[d.topic], d.topic).toBeDefined();
          expect(p[side].text, `${p.id} ${d.topic}`).not.toMatch(words[d.topic]);
        }
  });
  it('gives the salt that the sodium works out to', () => {
    // KitKat 97.4 mg and Lay's 500 mg of sodium, times 2.5.
    expect((97.4 * 2.5) / 1000).toBeCloseTo(0.24, 2);
    expect((500 * 2.5) / 1000).toBe(1.25);
    // Sprite 14 mg, Doritos 641 mg, Corn Flakes 490 mg.
    expect((14 * 2.5) / 1000).toBeCloseTo(0.04, 1);
    expect((641 * 2.5) / 1000).toBeCloseTo(1.6, 1);
    expect((490 * 2.5) / 1000).toBeCloseTo(1.2, 1);
  });
  it('no name leads to two products', () => {
    for (const p of PAIRS) for (const n of p.names) expect(PAIRS.filter((q) => pairFor(n, [q]))).toEqual([p]);
  });
  it('says so when two labels list the same things', () => {
    const same = PAIRS.filter((p) => p.differences.length === 0);
    expect(same.map((p) => p.id)).toEqual(['quaker-oats']);
    expect(same[0].headline).toMatch(/^The same\./);
  });
  it('keeps text the matcher can read', () => {
    const codes = (t: string) => findAdditives(t, index).additives.map((a) => a.code);
    expect(codes(PAIRS[0].india.text)).toEqual(expect.arrayContaining(['E330', 'E414', 'E445', 'E211', 'E110']));
    expect(codes(PAIRS[0].abroad.text)).not.toContain('E110');
  });
});

describe('pairProblems', () => {
  const base = PAIRS[0];
  const pair = (over: Partial<ProductPair>): ProductPair => ({ ...base, ...over });
  it('rejects words that are not on the label', () => {
    const wrong = { ...base.differences[1], india: { say: 'Colour 102', printed: 'COLOUR (102)' } };
    expect(pairProblems(pair({ differences: [wrong, base.differences[0]] }))).toEqual([
      'india: "COLOUR (102)" is not on the label',
    ]);
  });
  it('wants a country, a date and an https link for the photos', () => {
    const abroad = { ...base.abroad, country: ' ', photosFrom: 'last year', photos: 'http://example.org' };
    expect(pairProblems(pair({ abroad }))).toEqual([
      'abroad: no country',
      'abroad: no photo date',
      'abroad: photo link is not https',
    ]);
  });
  it('rejects two packs from one country, and tables per different amounts', () => {
    const abroad = { ...base.abroad, country: 'india', per: '100 g' as const };
    expect(pairProblems(pair({ abroad }))).toEqual([
      'both packs are from the same country',
      'the tables are not per the same amount',
    ]);
  });
  it('wants something in common, at most 4 differences, and a real check date', () => {
    expect(
      pairProblems(pair({ alike: [], differences: Array(5).fill(base.differences[0]), checkedOn: 'yes' })),
    ).toEqual(['more than 4 differences', 'nothing in common is listed', 'the check has no date']);
  });
  it('wants a source for a rule', () => {
    const rule = { ...base.rules[0], evidence: '' };
    expect(pairProblems(pair({ rules: [rule] }))[0]).toMatch(/rule without a source/);
  });
});

describe('pairFor', () => {
  it('finds a pair from a scan title, ignoring case, brackets and punctuation', () => {
    expect(pairFor('FANTA orange (750 ml)')?.id).toBe('fanta-orange');
    expect(pairFor('Lay’s Classic Salted')?.id).toBe('lays-salted');
    expect(pairFor('Kit-Kat')?.id).toBe('kitkat');
  });
  it('does not take another flavour, an unknown name or an empty one for a match', () => {
    for (const t of ['Fanta Apple', 'KitKat Dark', 'Coca-Cola Zero', 'Horlicks Chocolate', 'Masala noodles', '', '()'])
      expect(pairFor(t), t).toBeUndefined();
  });
});
