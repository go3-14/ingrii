import type { Read } from '../ocr/quality';
import type { FoundNutrition } from './parse';
import type { Nutrient } from './types';

/**
 * Below this the reader is often wrong. Measured on the label test (`label-test/README.md`): it marks 6 of the 9
 * wrong numbers and 9 of the 164 right ones.
 */
const SURE = 0.88;

/** What the person should compare with the pack first. */
export interface Doubts {
  /** Read, but the reader was not sure. */
  unsure: Nutrient[];
  /** Named on the label, but the number could not be read. */
  unread: Nutrient[];
}

export function doubtsIn({ at, unread }: FoundNutrition, read: Read): Doubts {
  // The text is the parts in order, with spaces and line ends between them.
  let end = 0;
  const parts = read.parts.map((p) => {
    const start = Math.max(end, read.text.indexOf(p.text, end));
    end = start + p.text.length;
    return { start, end, confidence: p.confidence };
  });
  const unsure = (Object.entries(at) as [Nutrient, number][])
    .filter(([, place]) => {
      const part = parts.find((p) => p.start <= place && place < p.end);
      return !part || part.confidence < SURE;
    })
    .map(([nutrient]) => nutrient);
  return { unsure, unread };
}
