import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE } from '../analysis/profile';
import { isEverydayFood } from '../data/foods';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { findAdditives } from '../matcher/matcher';
import { suggest } from '../matcher/near';
import { summarise } from '../nutrition/summary';
import { explain, type Entry } from './explain';
import { highlights } from './highlights';

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const index = buildIndex(
  read('../../public/data/additives.json') as Dataset,
  read('../../public/data/additives-india.json') as IndiaDataset,
);
const run = (text: string, avoid: string[] = [], additions: Parameters<typeof explain>[3] = []) =>
  explain(text, index, { ...DEFAULT_PROFILE, avoid }, additions).entries;
const brief = (entries: Entry[]) =>
  entries.map((e) => `${e.kind}:${e.kind === 'additive' ? e.additive.code : e.printed}`);

const dir = new URL('../../label-test/answers/', import.meta.url);
const packs = readdirSync(dir)
  .map((f) => (JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { ingredientsText: string | null }).ingredientsText)
  .filter((t): t is string => !!t);

describe('explain', () => {
  it('gives one line per ingredient, in label order', () => {
    expect(brief(run('Refined Wheat Flour (Maida), Sugar, Emulsifiers (322, 471), Karawan Extract'))).toEqual([
      'word:Refined Wheat Flour',
      'food:Sugar',
      'additive:E322',
      'additive:E471',
      'unknown:Karawan Extract',
    ]);
  });
  it('keeps what is inside a seasoning with it', () => {
    const e = run('Rice, Seasoning (Salt, Tomato Powder (0.4%), Flavour Enhancers (627, 631)), Clove');
    expect(e.filter((x) => x.group === 'Seasoning').map((x) => x.key)).toEqual([
      'food-salt',
      'food-tomatopowder',
      'E627',
      'E631',
    ]);
    expect(e.find((x) => x.key === 'food-tomatopowder')?.percent).toBe(0.4);
  });
  it('keeps a bare code that has a name beside it in the bracket', () => {
    expect(brief(run('Colours (150d, Curcumin)')).sort()).toEqual(['additive:E100', 'additive:E150d']);
  });
  it('shows an unknown item next to a known one', () => {
    expect(brief(run('Clove and Karawan Extract'))).toEqual(['food:Clove', 'unknown:Karawan Extract']);
  });
  it('shows an unknown name that is alone in a bracket', () => {
    expect(brief(run('Emulsifier (Karawan), Vegetable Oil (Zumba)'))).toEqual([
      'unknown:Karawan',
      'food:Vegetable Oil',
      'unknown:Zumba',
    ]);
  });
  it('shows a code that is not in our data', () => {
    expect(brief(run('Sugar, INS 9999'))).toEqual(['food:Sugar', 'unknown:E9999']);
  });
  it('uses a person’s own note, whatever the capitals and spacing', () => {
    const e = run('KARAWAN  EXTRACT', [], [{ name: 'karawan extract', note: 'From a tree', date: '2026-12-22' }]);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ kind: 'yours', addition: { note: 'From a tree' } });
  });
  it('flags only what is on the avoid list', () => {
    const levels = run('Emulsifiers (322, 471)', ['E471']).map((e) => e.kind === 'additive' && e.flag.level);
    expect(levels).toEqual(['none', 'avoid']);
  });
  it('never flags or explains a misspelt name', () => {
    expect(brief(run('Lecthin', ['E322']))).toEqual(['unknown:Lecthin']);
  });
  it('gives nothing for empty text', () => {
    expect(run('')).toEqual([]);
  });

  it('lists every additive the matcher finds on the real packs', () => {
    for (const text of packs) {
      const listed = new Set(run(text).flatMap((e) => (e.kind === 'additive' ? [e.additive.code] : [])));
      expect(listed, text.slice(0, 60)).toEqual(new Set(findAdditives(text, index).additives.map((a) => a.code)));
    }
  });
  it('recognises at least 95% of the ingredients on the real packs', () => {
    const all = packs.flatMap((t) => run(t));
    const known = all.filter((e) => e.kind !== 'unknown').length;
    expect(all.length).toBeGreaterThan(400);
    expect(known / all.length).toBeGreaterThanOrEqual(0.95);
  });
});

describe('isEverydayFood', () => {
  it('needs every word to be known', () => {
    expect(isEverydayFood('Dehydrated Onion Powder')).toBe(true);
    expect(isEverydayFood('Karawan Extract')).toBe(false);
    expect(isEverydayFood('Onion Karawan')).toBe(false);
  });
  it('needs a food, not only a way of preparing one', () => {
    expect(isEverydayFood('Dried Powder')).toBe(false);
    expect(isEverydayFood('')).toBe(false);
  });
});

describe('suggest', () => {
  it.each([
    ['lecthin', 'lecithin'],
    ['citrlc acid', 'citric acid'],
    ['sodlum benzoate', 'sodium benzoate'],
    ['tartrazlne', 'tartrazine'],
    ['xanthan qum', 'xanthan gum'],
    ['monosodlum glutamate', 'monosodium glutamate'],
    ['palmolien', 'Palmolein'],
  ])('asks whether "%s" is "%s"', (written, name) => {
    expect(suggest(written, index)?.name).toBe(name);
  });
  it.each(['karawan extract', 'maltitol', '2l1', 'E221', 'salt', 'Vitamin A', 'Taurine', 'Inositol'])(
    'asks nothing about "%s"',
    (written) => {
      expect(suggest(written, index)).toBeNull();
    },
  );
  it('asks nothing about correctly printed packs', () => {
    const asked = packs.flatMap((t) =>
      run(t).flatMap((e) => (e.kind === 'unknown' && suggest(e.printed, index) ? [e.printed] : [])),
    );
    expect(asked).toEqual([]);
  });
});

describe('highlights', () => {
  const text = 'Refined Wheat Flour (Maida) (48%), Sugar, Emulsifiers (322, 471), Karawan Extract';
  it('puts the person’s own list first and stops at three', () => {
    const h = highlights(run(text, ['E471']), [{ id: 'gluten', label: 'Gluten', word: 'Wheat' }], null);
    expect(h.map((x) => x.id)).toEqual(['avoid', 'allergens', 'first']);
    expect(h[2].why).toContain('48%');
  });
  it('names the UK limits when it calls something high', () => {
    const nutrition = summarise(
      {
        basis: '100g',
        values: {
          energy: 440,
          protein: 9,
          carbohydrate: 62,
          sugars: 3,
          addedSugars: 2,
          fat: 17,
          saturatedFat: 8,
          transFat: 0.1,
          sodium: 1100,
        },
      },
      { packSize: 70 },
    );
    const [first] = highlights(run(text), [], nutrition);
    expect(first).toMatchObject({ id: 'high', section: 'nutrition' });
    expect(first.why).toMatch(/UK limits/);
  });
  it('has nothing to say about nothing', () => {
    expect(highlights([], [], null)).toEqual([]);
  });
});
