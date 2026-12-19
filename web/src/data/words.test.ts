import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WORDS, WORD_SOURCES, findWords } from './words';

const ids = (text: string) => findWords(text).map((m) => m.word.id);

describe('ingredient words', () => {
  it('gives every word an explanation, a source and the exact wording relied on', () => {
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
    for (const w of WORDS) {
      for (const field of [w.text, w.ref, w.evidence]) expect(field.trim(), w.id).not.toBe('');
      expect(WORD_SOURCES[w.source], w.id).toBeTruthy();
    }
  });
  it('makes no health claims', () => {
    expect(JSON.stringify(WORDS.map((w) => [w.term, w.text]))).not.toMatch(
      /\b(safe|unsafe|toxic|danger\w*|harm\w*|cancer|avoid|healthy|unhealthy|bad|junk)\b/i,
    );
  });
  it('has patterns without capturing groups, which findWords relies on', () => {
    for (const w of WORDS) expect(new RegExp(`${w.pattern}|`).exec('')?.length, w.id).toBe(1);
  });
  it.each([
    ['Refined Wheat Flour (Maida), Sugar', ['maida']],
    ['Wheat Flour (Atta)', ['atta']],
    ['Refined Palmolein Oil', ['palmolein']],
    ['Refined Palm Oil', ['palm-oil']],
    ['Cornstarch, corn starch, Maize Starch', ['maize-starch', 'maize-starch', 'maize-starch']],
    ['Invert Syrup, Invert Sugar Syrup', ['invert-sugar', 'invert-sugar']],
    ['Hydrogenated Vegetable Fats', ['hydrogenated-fat']],
    ['Artificial (Milk, Caramel and Vanilla) Flavouring Substances', ['artificial-flavour']],
    ['Nature-identical flavouring substance, natural flavour', ['nature-identical-flavour', 'natural-flavour']],
    ['Hydrolyzed Vegetable Protein (HVP)', ['hydrolysed-vegetable-protein', 'hydrolysed-vegetable-protein']],
  ])('reads "%s"', (text, expected) => expect(ids(text)).toEqual(expected));
  it('reads words split over two lines and keeps the offsets', () => {
    const text = 'Sugar, Nature\nIdentical  Flavouring\nSubstances, Salt';
    const [m] = findWords(text);
    expect(m.word.id).toBe('nature-identical-flavour');
    expect(text.slice(m.start, m.end)).toBe('Nature\nIdentical  Flavouring\nSubstances');
  });
  it('does not match inside other words, or plain ingredients', () => {
    expect(ids('Regattas, Polydextrose, Wheat, Milk, Sugar, Natural Colour, Cocoa')).toEqual([]);
  });
  it('explains at least one word on most of the test packs', () => {
    const packs = readdirSync('label-test/answers')
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(readFileSync(`label-test/answers/${f}`, 'utf8')) as { ingredientsText?: string | null })
      .filter((p) => p.ingredientsText);
    const explained = packs.filter((p) => ids(p.ingredientsText ?? '').length > 0);
    expect(explained.length).toBeGreaterThan(packs.length / 2);
  });
});
