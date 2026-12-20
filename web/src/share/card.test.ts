import { describe, expect, it } from 'vitest';
import { summarise } from '../nutrition/summary';
import { NUTRIENTS, type NutritionReading } from '../nutrition/types';
import { fileName, layoutCard, lineHeight, publicSite, wrap, type Card, type Measure, type ShareInput } from './card';

// About as wide as the real font, and wider for capitals.
const measure: Measure = (text, { size }) => [...text].reduce((w, c) => w + size * (/[A-Z]/.test(c) ? 0.72 : 0.55), 0);

const reading = (values: Partial<NutritionReading['values']>): NutritionReading => ({
  basis: '100g',
  values: { ...(Object.fromEntries(NUTRIENTS.map((n) => [n, null])) as NutritionReading['values']), ...values },
});
const base: ShareInput = {
  name: 'Masala noodles',
  madeUp: false,
  fromOpenFoodFacts: false,
  date: new Date(2026, 11, 21),
  site: null,
  nutrition: null,
  additives: null,
  unknownCodes: [],
};
const texts = (c: Card) => c.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : []));
const all = (input: Partial<ShareInput>) => texts(layoutCard({ ...base, ...input }, measure)).join(' ');
const additive = (n: number) => ({ code: `E${100 + n}`, name: `Additive number ${n}`, job: 'Colour' });

/** Every line is inside the picture and no two lines sit on top of each other. */
function expectTidy(card: Card) {
  const lines = card.shapes.flatMap((s) => (s.kind === 'text' ? [{ ...s, h: lineHeight(s.style) }] : []));
  for (const a of lines) {
    expect(a.x, a.text).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w, a.text).toBeLessThanOrEqual(card.width);
    expect(a.y + a.h, a.text).toBeLessThanOrEqual(card.height);
    for (const b of lines) {
      if (a === b) continue;
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(apart, `"${a.text}" and "${b.text}"`).toBe(true);
    }
  }
}

describe('wrap', () => {
  const style = { size: 10, weight: 400 } as const;
  it('keeps every word', () => {
    expect(wrap('one two three four', 60, style, measure).join(' ')).toBe('one two three four');
  });
  it('breaks a word that is too long without losing letters', () => {
    const lines = wrap('a'.repeat(50), 60, style, measure);
    expect(lines.join('')).toBe('a'.repeat(50));
    for (const l of lines) expect(measure(l, style)).toBeLessThanOrEqual(60);
  });
  it('ends with … when cut short, and still fits', () => {
    const lines = wrap('one two three four five six', 60, style, measure, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/…$/);
    expect(measure(lines[1], style)).toBeLessThanOrEqual(60);
  });
});

describe('layoutCard', () => {
  it('fits long names, many additives and wide amounts', () => {
    const nutrition = summarise(
      reading({ sugars: 99.9, addedSugars: 0.01, sodium: 12345, fat: 33.3, saturatedFat: 22.2 }),
      { packSize: 12000, servingSize: 30 },
    );
    const long = 'Wonderfully Extraordinarily Crunchy Multigrain Masala Puffs '.repeat(5);
    for (const name of [long, 'W'.repeat(300), 'मसाला नूडल्स', null]) {
      expectTidy(
        layoutCard(
          {
            ...base,
            name,
            madeUp: true,
            nutrition,
            site: 'a-very-long-address.example.com/'.repeat(5),
            additives: Array.from({ length: 30 }, (_, i) => ({ ...additive(i), name: long })),
            unknownCodes: Array.from({ length: 60 }, (_, i) => `E${2000 + i}`),
          },
          measure,
        ),
      );
    }
  });
  it('says "Not listed" for missing values, never zero', () => {
    const nutrition = summarise(reading({ sugars: 5 }), {});
    expect(all({ nutrition }).match(/Not listed/g)).toHaveLength(4);
    expect(all({ nutrition })).not.toMatch(/\b0 g/);
    expectTidy(layoutCard({ ...base, nutrition }, measure));
  });
  it('says when values were left out because they cannot be true', () => {
    const nutrition = summarise(reading({ sugars: 50, carbohydrate: 10 }), {});
    expect(all({ nutrition })).toContain('did not add up');
  });
  it('always labels the levels as UK limits', () => {
    const nutrition = summarise(reading({ sugars: 50 }), {});
    expect(all({ nutrition })).toContain('High (UK limit)');
  });
  it('tells no ingredient list apart from no additives found', () => {
    expect(all({ additives: null })).not.toContain('Additives');
    expect(all({ additives: [] })).toContain('None that we know were found');
  });
  it('counts the additives it has no room for', () => {
    const list = (n: number) => all({ additives: Array.from({ length: n }, (_, i) => additive(i)) });
    expect(list(12)).toContain('and 4 more');
    expect(list(9)).not.toContain('more');
    expect(list(9)).toContain('Additive number 8');
  });
  it('credits Open Food Facts for a barcode result only', () => {
    expect(all({ fromOpenFoodFacts: true })).toContain('Open Food Facts');
    expect(all({})).not.toContain('Open Food Facts');
  });
  it('names codes we do not know', () => {
    expect(all({ additives: [], unknownCodes: ['E1999'] })).toContain('not in our data: E1999');
  });
  it('shows the date, marks made-up examples, and prints the site only when there is one', () => {
    expect(all({})).toContain('21 December 2026');
    expect(all({})).not.toContain('Made-up');
    expect(all({ madeUp: true })).toContain('Made-up example, not a real product');
    expect(all({ site: 'ingrii.example' })).toContain('ingrii.example');
  });
});

describe('publicSite', () => {
  const site = (u: string) => publicSite(new URL(u));
  it('prints a public address, with its folder', () => {
    expect(site('https://someone.github.io/ingrii/#/results')).toBe('someone.github.io/ingrii');
    expect(site('https://example.com/index.html')).toBe('example.com');
  });
  it('leaves out a copy on someone’s own computer or network', () => {
    for (const u of ['http://localhost:5173/', 'https://localhost/', 'https://192.168.1.5/', 'https://pc.local/']) {
      expect(site(u), u).toBeNull();
    }
  });
});

describe('fileName', () => {
  it('is short and has no odd characters', () => {
    expect(fileName('Lay’s: Magic / Masala!')).toBe('ingrii-lay-s-magic-masala.png');
    expect(fileName('मसाला')).toBe('ingrii-मसाला.png');
    expect(fileName('../..')).toBe('ingrii-label.png');
    expect(fileName(null)).toBe('ingrii-label.png');
    expect(fileName('x'.repeat(200)).length).toBeLessThan(60);
  });
});
