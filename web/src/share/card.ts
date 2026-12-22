import type { NutritionSummary } from '../nutrition/summary';

/**
 * The picture of a result that people can share: what goes on it, and where. Pure, so it can be tested;
 * `draw.ts` puts it on a canvas.
 *
 * Nothing about the person goes on it: flags and allergens come from their profile, so there is no field
 * for them here. It holds only what the label says.
 */
export interface ShareInput {
  /** The name of the food. `null` when nobody gave it one. */
  name: string | null;
  madeUp: boolean;
  /** The label details came from a barcode lookup, so the picture has to credit Open Food Facts. */
  fromOpenFoodFacts: boolean;
  date: Date;
  /** Where the app is, such as "ingrii.in". `null` when it has no public address. */
  site: string | null;
  nutrition: NutritionSummary | null;
  /** `null` when there was no ingredient list. */
  additives: { code: string; name: string; job: string }[] | null;
  unknownCodes: string[];
}

export interface TextStyle {
  size: number;
  weight: 400 | 600 | 700;
  display?: boolean;
}
export type Shape =
  | { kind: 'box'; x: number; y: number; w: number; h: number; color: string; radius?: number }
  /** `y` is the top of the line. */
  | { kind: 'text'; text: string; x: number; y: number; w: number; color: string; style: TextStyle };
export interface Card {
  width: number;
  height: number;
  shapes: Shape[];
}
export type Measure = (text: string, style: TextStyle) => number;

const WIDTH = 1080;
const PAD = 64;
const INNER = WIDTH - 2 * PAD;
const COLOR = {
  basil: '#0b7476',
  pale: '#cdeee9',
  saffron: '#ff6f59',
  bg: '#e6f6f4',
  card: '#ffffff',
  ink: '#12323a',
  muted: '#3f6b73',
  line: '#bfe3de',
};
const ROWS = ['sugars', 'addedSugars', 'salt', 'saturatedFat', 'fat'];
const MAX_ADDITIVES = 8;
const LEVEL = { low: 'Low', medium: 'Medium', high: 'High' };
export const lineHeight = (s: TextStyle) => Math.round(s.size * 1.35);

/** Splits text into lines that fit, breaking words that are too long. Ends with "…" when it is cut short. */
export function wrap(text: string, width: number, style: TextStyle, measure: Measure, maxLines = Infinity): string[] {
  const fits = (s: string) => measure(s, style) <= width;
  const lines: string[] = [];
  let line = '';
  for (let word of text.trim().split(/\s+/)) {
    if (line && fits(`${line} ${word}`)) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (!fits(word)) {
      const letters = [...word];
      let n = letters.length - 1;
      while (n > 1 && !fits(letters.slice(0, n).join(''))) n--;
      if (n < 1) break;
      lines.push(letters.slice(0, n).join(''));
      word = letters.slice(n).join('');
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const letters = [...lines[maxLines - 1]];
  while (letters.length && !fits(`${letters.join('').trimEnd()}…`)) letters.pop();
  return [...lines.slice(0, maxLines - 1), `${letters.join('').trimEnd()}…`];
}

export function layoutCard(input: ShareInput, measure: Measure): Card {
  const shapes: Shape[] = [];
  let y = 0;
  const text = (
    value: string,
    style: TextStyle,
    color: string,
    { x = PAD, w = INNER, maxLines = Infinity, gap = 0 } = {},
  ) => {
    for (const line of wrap(value, w, style, measure, maxLines)) {
      shapes.push({ kind: 'text', text: line, x, y, w: measure(line, style), color, style });
      y += lineHeight(style);
    }
    y += gap;
  };
  /** Draws what `inside` adds on a box as tall as it needs. */
  const boxed = (box: { x: number; w: number; color: string; radius?: number }, pad: number, inside: () => void) => {
    const at = shapes.length;
    const top = y;
    y += pad;
    inside();
    y += pad;
    shapes.splice(at, 0, { kind: 'box', y: top, h: y - top, ...box });
  };
  const heading = (value: string) => text(value, { size: 40, weight: 700, display: true }, COLOR.basil, { gap: 12 });
  const small: TextStyle = { size: 28, weight: 400 };

  boxed({ x: 0, w: WIDTH, color: COLOR.basil }, 52, () => {
    text('ingrii', { size: 44, weight: 700, display: true }, COLOR.saffron, { gap: 12 });
    text(input.name ?? 'A food label', { size: 64, weight: 700, display: true }, '#ffffff', { maxLines: 3, gap: 8 });
    if (input.madeUp) text('Made-up example, not a real product', { size: 32, weight: 600 }, COLOR.saffron);
    const date = input.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    text(`What the label says. Picture made on ${date}.`, small, COLOR.pale);
  });
  y += 44;

  if (input.nutrition) {
    const { scope, rows, problems } = input.nutrition;
    heading(`In ${scope}`);
    const shown = ROWS.map((key) => rows.find((r) => r.key === key)).filter((r) => r !== undefined);
    boxed({ x: PAD, w: INNER, color: COLOR.card, radius: 28 }, 16, () => {
      shown.forEach((row, i) => {
        if (i) shapes.push({ kind: 'box', x: PAD + 32, y, w: INNER - 64, h: 2, color: COLOR.line });
        y += 16;
        const top = y;
        const amount = row.amount ?? 'Not listed';
        const big: TextStyle = { size: 40, weight: 700 };
        const w = measure(amount, big);
        shapes.push({
          kind: 'text',
          text: amount,
          x: WIDTH - PAD - 32 - w,
          y,
          w,
          color: row.amount ? COLOR.ink : COLOR.muted,
          style: big,
        });
        const left = { x: PAD + 32, w: INNER - 64 - w - 32 };
        text(row.name, { size: 36, weight: 600 }, COLOR.ink, left);
        const detail = [row.level && `${LEVEL[row.level]} (UK limit)`, row.detail].filter(Boolean).join(' · ');
        if (detail) text(detail, small, COLOR.muted, left);
        y = Math.max(y, top + lineHeight(big)) + 16;
      });
    });
    y += 16;
    if (problems.length) text('Some values did not add up and were left out.', small, COLOR.muted);
    if (shown.some((r) => r.level)) {
      text('High, medium and low are UK limits for 100 g or ml. India has not set its own yet.', small, COLOR.muted);
    }
    y += 32;
  }

  if (input.additives) {
    const all = input.additives;
    heading(all.length ? `Additives found: ${all.length}` : 'Additives');
    if (!all.length) text('None that we know were found in the ingredient list.', { size: 34, weight: 400 }, COLOR.ink);
    // One left over gets its own line instead of "and 1 more".
    const count = all.length === MAX_ADDITIVES + 1 ? all.length : MAX_ADDITIVES;
    for (const a of all.slice(0, count)) {
      text(`${a.code}  ${a.name}${a.job ? ` (${a.job.toLowerCase()})` : ''}`, { size: 34, weight: 400 }, COLOR.ink, {
        maxLines: 2,
        gap: 6,
      });
    }
    if (all.length > count) text(`and ${all.length - count} more`, { size: 34, weight: 600 }, COLOR.ink);
    if (input.unknownCodes.length) {
      text(`Also printed, but not in our data: ${input.unknownCodes.join(', ')}`, small, COLOR.muted, { maxLines: 2 });
    }
    y += 32;
  }

  shapes.push({ kind: 'box', x: PAD, y, w: INNER, h: 2, color: COLOR.line });
  y += 24;
  const origin = input.fromOpenFoodFacts
    ? 'Label details from Open Food Facts (openfoodfacts.org), under the Open Database License.'
    : 'Copied from a label, by a phone or by hand.';
  text(`${origin} Check the pack itself. Information, not medical advice.`, small, COLOR.muted);
  if (input.site) text(input.site, { size: 34, weight: 700 }, COLOR.basil, { maxLines: 1 });
  y += 48;
  return { width: WIDTH, height: y, shapes: [{ kind: 'box', x: 0, y: 0, w: WIDTH, h: y, color: COLOR.bg }, ...shapes] };
}

/** The address to print, or `null` for a copy running on someone's own computer. */
export function publicSite(url: Pick<URL, 'protocol' | 'hostname' | 'pathname'>): string | null {
  if (url.protocol !== 'https:' || !/\.[a-z]/i.test(url.hostname) || /\.(local|internal|lan)$/i.test(url.hostname)) {
    return null;
  }
  return url.hostname + url.pathname.replace(/(index\.html)?$/, '').replace(/\/$/, '');
}

export function fileName(name: string | null): string {
  const slug = (name ?? 'label')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `ingrii-${[...slug].slice(0, 40).join('') || 'label'}.png`;
}
