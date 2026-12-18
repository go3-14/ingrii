import type { FlagLevel } from '../analysis/flags';

const LABEL: Record<FlagLevel, string> = { avoid: 'Avoid', check: 'Check', none: 'No flag' };

/** Level is always spelled out, never colour alone. */
export function Tag({ level }: { level: FlagLevel }) {
  return <span className={`tag ${level}`}>{LABEL[level]}</span>;
}
