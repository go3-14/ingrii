import type { AdditiveIndex } from '../data/index';
import { suggest, type Suggestion } from '../matcher/near';
import { additionKey } from '../state/additions';
import { entriesOf, type Entry } from './explain';

export interface Question {
  printed: string;
  suggestion: Suggestion;
}

/** What to ask about: unknown names close to one we know, except those the person said to keep. */
export function questionsFor(entries: Entry[], index: AdditiveIndex, kept: readonly string[]): Question[] {
  const skip = new Set(kept.map(additionKey));
  return entriesOf(entries, 'unknown').flatMap(({ printed }) => {
    const suggestion = skip.has(additionKey(printed)) ? null : suggest(printed, index);
    return suggestion ? [{ printed, suggestion }] : [];
  });
}

/** The label text with a misread name put right. Line breaks inside the name are allowed for. */
export function applyAnswer(text: string, q: Question): string {
  const words = q.printed.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${words.join('\\s+')}(?![\\p{L}\\p{N}])`, 'giu');
  return text.replace(pattern, () => q.suggestion.name);
}
