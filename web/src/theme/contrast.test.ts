import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEMES } from './themes';

// Reads the real stylesheet, so the colours that ship are the colours that are checked.
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

type Rgba = [number, number, number, number];

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

function tokens(id: string): Record<string, string> {
  const base = block(':root');
  if (id === 'teal-coral') return base;
  return { ...base, ...block(`html[data-theme='${id}']`) };
}

function parse(v: string, t: Record<string, string>): Rgba {
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return parse(t[ref[1]!]!, t);
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  m = v.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1]!.split(',').map((x) => parseFloat(x));
    return [p[0]!, p[1]!, p[2]!, p[3] ?? 1];
  }
  if (v === 'transparent') return [0, 0, 0, 0];
  throw new Error(`cannot read colour ${v}`);
}

/** `top` laid over an opaque `under`. */
function over(top: Rgba, under: Rgba): Rgba {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i]! * a + under[i]! * (1 - a)).concat(1) as Rgba;
}

function luminance([r, g, b]: Rgba): number {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe.each(THEMES.map((t) => t.id))('contrast in %s', (id) => {
  const t = tokens(id);
  const c = (name: string) => parse(t[name]!, t);
  const bg = c('--bg');
  // The lightest the ground gets: the background plus the strongest glow at its centre.
  const grounds = [
    bg,
    over(c('--glow-1'), bg),
    over(c('--glow-2'), bg),
    over(c('--glow-3'), bg),
    over(c('--glow-avoid'), bg),
    over(c('--glow-check'), bg),
  ];
  const surfaces = grounds.map((g) => over(c('--card'), g));
  const AA = 4.5;

  const check = (label: string, fg: Rgba, bgs: Rgba[]) =>
    it(label, () => {
      for (const b of bgs) expect(ratio(over(fg, b), b), `${label} on ${b.map(Math.round)}`).toBeGreaterThanOrEqual(AA);
    });

  check('text on the page', c('--ink'), grounds);
  check('text on cards', c('--ink'), surfaces);
  check('muted text on the page', c('--muted'), grounds);
  check('muted text on cards', c('--muted'), surfaces);
  check('headings', c('--title'), grounds);
  check('links and codes on cards', c('--brand'), surfaces);
  check('teal section headings', c('--hue-teal'), grounds);
  check('violet section headings', c('--hue-violet'), grounds);
  check('coral section headings', c('--hue-coral'), grounds);
  check('avoid headings', c('--avoid-fg'), grounds);
  check('check headings', c('--check-fg'), grounds);
  it('button text on the button', () => {
    expect(ratio(c('--brand-ink'), c('--brand'))).toBeGreaterThanOrEqual(AA);
  });
  it('dark text on the coral buttons', () => {
    expect(ratio(c('--cta-ink'), c('--brand-2'))).toBeGreaterThanOrEqual(AA);
  });
  for (const level of ['avoid', 'check', 'none']) {
    it(`${level} text on its tint, over a card`, () => {
      for (const s of surfaces) {
        const tint = over(c(`--${level}-bg`), s);
        expect(ratio(c(`--${level}-fg`), tint)).toBeGreaterThanOrEqual(AA);
      }
    });
  }
  it('highlighted words', () => {
    for (const s of surfaces) expect(ratio(c('--ink'), over(c('--mark-bg'), s))).toBeGreaterThanOrEqual(AA);
  });
  it('header text on the header', () => {
    const head = c('--head-bg')[3] === 0 ? grounds : [over(c('--head-bg'), bg)];
    for (const h of head) expect(ratio(c('--head-ink'), h)).toBeGreaterThanOrEqual(AA);
  });
});

describe('flag colours keep their meaning', () => {
  it('uses the same hue family for each level in every theme', () => {
    const hue = ([r, g, b]: Rgba) => {
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min || 1;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    const near = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) < 25;
    for (const level of ['avoid', 'check', 'none']) {
      const hues = THEMES.map((th) => {
        const t = tokens(th.id);
        return hue(parse(t[`--${level}-fg`]!, t));
      });
      for (const h of hues) expect(near(h, hues[0]!), `${level} hues ${hues.map(Math.round)}`).toBe(true);
    }
  });
});
