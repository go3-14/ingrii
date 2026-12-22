import { Fragment } from 'react';
import type { Match } from '../matcher/matcher';

/**
 * Label text with the matched parts marked. Built from React elements, never from HTML strings.
 * With `onPick`, each marked word is a button that names its additive.
 */
export function Highlighted({
  text,
  matches,
  onPick,
  active,
}: {
  text: string;
  matches: Match[];
  onPick?: (code: string, el: HTMLElement) => void;
  /** The additive being shown, so its words can look selected. */
  active?: string | null;
}) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of matches) {
    if (m.start < at) continue;
    parts.push(<Fragment key={`t${at}`}>{text.slice(at, m.start)}</Fragment>);
    const word = text.slice(m.start, m.end);
    parts.push(
      onPick ? (
        <button
          key={`m${m.start}`}
          type="button"
          className="hit"
          aria-pressed={active === m.additive.code}
          aria-label={`${word}: show ${m.additive.code} ${m.additive.name}`}
          onClick={(e) => onPick(m.additive.code, e.currentTarget)}
        >
          {word}
        </button>
      ) : (
        <mark key={`m${m.start}`}>{word}</mark>
      ),
    );
    at = m.end;
  }
  parts.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}
