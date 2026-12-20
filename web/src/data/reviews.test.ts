import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { IndiaDataset } from './india';
import { ABOUT_REVIEWS, WORD_REVIEWS, aboutChecked, wordChecked } from './reviews';
import { WORDS } from './words';

const india = JSON.parse(
  readFileSync(new URL('../../public/data/additives-india.json', import.meta.url), 'utf8'),
) as IndiaDataset;
const about = new Map(india.additives.filter((a) => a.about).map((a) => [a.code, a.about!.text]));
const words = new Map(WORDS.map((w) => [w.id, w.text]));

describe('reviews', () => {
  it.each(Object.entries(ABOUT_REVIEWS))('%s: the checked text is still the text shown', (code, review) => {
    expect(about.has(code), `${code} has no about line`).toBe(true);
    expect(review.text, `${code} changed after it was checked: check it again`).toBe(about.get(code));
    expect(review.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(Object.entries(WORD_REVIEWS))('%s: the checked text is still the text shown', (id, review) => {
    expect(words.has(id), `${id} is not a word`).toBe(true);
    expect(review.text, `${id} changed after it was checked: check it again`).toBe(words.get(id));
    expect(review.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('counts a line as checked only while its text is the text that was checked', () => {
    ABOUT_REVIEWS.ETEST = { text: 'Old wording.', date: '2026-12-21' };
    WORD_REVIEWS.wtest = { text: 'Same wording.', date: '2026-12-21' };
    try {
      expect(aboutChecked('ETEST', 'Old wording.')).toBe(true);
      expect(aboutChecked('ETEST', 'New wording.')).toBe(false);
      expect(aboutChecked('E999', 'Old wording.')).toBe(false);
      expect(wordChecked('wtest', 'Same wording.')).toBe(true);
      expect(wordChecked('wtest', 'Other wording.')).toBe(false);
    } finally {
      delete ABOUT_REVIEWS.ETEST;
      delete WORD_REVIEWS.wtest;
    }
  });
});
