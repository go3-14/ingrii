import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEMES, parseTheme } from './themes';

describe('parseTheme', () => {
  it('keeps every known theme', () => {
    for (const t of THEMES) expect(parseTheme(t.id)).toBe(t.id);
  });
  it('falls back to the default for anything else', () => {
    for (const bad of [null, undefined, '', 'neon', 42, {}, ['light']]) expect(parseTheme(bad)).toBe(DEFAULT_THEME);
  });
});
