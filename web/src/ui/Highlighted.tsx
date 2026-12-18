import { Fragment } from 'react';
import type { Match } from '../matcher/matcher';

/** Label text with the matched parts marked. Built from React elements, never from HTML strings. */
export function Highlighted({ text, matches }: { text: string; matches: Match[] }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of matches) {
    if (m.start < at) continue;
    parts.push(<Fragment key={`t${at}`}>{text.slice(at, m.start)}</Fragment>);
    parts.push(<mark key={`m${m.start}`}>{text.slice(m.start, m.end)}</mark>);
    at = m.end;
  }
  parts.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}
