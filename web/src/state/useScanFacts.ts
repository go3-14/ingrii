import { useMemo } from 'react';
import { detectClaims } from '../claims/claims';
import type { AdditiveIndex } from '../data/index';
import { findWords } from '../data/words';
import { lessonsFor } from '../lessons/lessons';
import { findAdditives } from '../matcher/matcher';
import type { CurrentScan } from './context';

/**
 * What the current scan contains: the additives found, the plain-language words, and the lessons that fit it.
 * Derived from the scan each time, never stored. Shared by the results screen and the Learn screen.
 */
export function useScanFacts(scan: CurrentScan | null, index: AdditiveIndex | null) {
  const result = useMemo(() => (scan && index ? findAdditives(scan.text, index) : null), [scan, index]);
  const words = useMemo(
    () => (scan ? [...new Map(findWords(scan.text).map((m) => [m.word.id, m.word])).values()] : []),
    [scan],
  );
  const lessons = useMemo(
    () =>
      scan
        ? lessonsFor({
            hasText: scan.text.trim().length > 0,
            hasNutrition: Boolean(scan.nutrition),
            hasClaim: detectClaims(scan.text).length > 0,
            perServing: scan.nutrition?.basis === 'serving',
            wordKinds: words.map((w) => w.kind),
          })
        : [],
    [scan, words],
  );
  return { result, words, lessons };
}
