export const THEMES = [
  { id: 'teal-coral', label: 'Teal & Coral', swatch: ['#3dd9c5', '#ff7a63'], color: '#071417' },
  { id: 'plum-peach', label: 'Plum & Peach', swatch: ['#d6a2ff', '#ffb38a'], color: '#140a18' },
  { id: 'ink-sky', label: 'Ink & Sky', swatch: ['#62c8ff', '#a48bff'], color: '#060d18' },
  { id: 'light', label: 'Light', swatch: ['#0b7476', '#ff6f59'], color: '#e6f6f4' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];
export const DEFAULT_THEME: ThemeId = 'teal-coral';
export const THEME_KEY = 'ingrii.theme.v1';

/** Anything stored that is not a known theme becomes the default. */
export function parseTheme(raw: unknown): ThemeId {
  return THEMES.find((t) => t.id === raw)?.id ?? DEFAULT_THEME;
}

export function loadTheme(): ThemeId {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(id: ThemeId): void {
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}

export function applyTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
  const color = THEMES.find((t) => t.id === id)?.color;
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
