import { describe, expect, it } from 'vitest';
import { WORDS } from '../data/words';
import { LESSONS, lessonById, lessonSources, lessonsFor, type ScanFacts } from './lessons';
import { SAMPLE_PACK } from './samplePack';

describe('lessons data', () => {
  it('has the six lessons from the plan, with unique ids', () => {
    expect(LESSONS).toHaveLength(6);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(6);
  });
  it('rests every written lesson on sources, with the regulation’s own words', () => {
    for (const l of LESSONS.filter((x) => x.status === 'draft')) {
      expect(l.points.length, l.id).toBeGreaterThan(0);
      for (const p of l.points) {
        expect(p.ref, l.id).toMatch(/Regulation/);
        expect(p.evidence.length, `${l.id}: ${p.text}`).toBeGreaterThan(10);
      }
    }
  });
  it('names every regulation a lesson quotes, once', () => {
    const sources = (id: string) => lessonSources(lessonById(id)!).map((x) => x.url);
    expect(sources('front-of-pack-claims')).toHaveLength(2);
    expect(sources('salt-vs-sodium')).toHaveLength(1);
  });
  it('leaves a lesson with no source empty rather than guessing', () => {
    for (const l of LESSONS.filter((x) => x.status === 'needs-source')) expect(l.points).toEqual([]);
  });
  it('never judges a food in the lesson text', () => {
    const text = LESSONS.flatMap((l) => [l.title, l.summary, l.tryIt ?? '', ...l.points.map((p) => p.text)]).join(' ');
    expect(text).not.toMatch(/\b(toxic|dangerous|unsafe|junk|healthy|unhealthy|bad for you|good for you)\b/i);
  });
  it('has words to list for each lesson that names a word kind', () => {
    for (const l of LESSONS.filter((x) => x.wordKind)) {
      expect(
        WORDS.some((w) => w.kind === l.wordKind),
        l.id,
      ).toBe(true);
    }
  });
});

describe('every lesson link resolves', () => {
  it('finds the lesson for each id used by lessonsFor', () => {
    const all: ScanFacts = {
      hasText: true,
      hasNutrition: true,
      perServing: false,
      hasClaim: true,
      wordKinds: ['sugar', 'fat'],
    };
    for (const l of lessonsFor(all)) expect(lessonById(l.id)).toBe(l);
  });
  it('finds the lesson for each line of the sample pack', () => {
    for (const line of SAMPLE_PACK.lines) {
      if (line.lesson) expect(lessonById(line.lesson), line.text).toBeDefined();
    }
  });
});

describe('lessonsFor', () => {
  const none: ScanFacts = { hasText: false, hasNutrition: false, perServing: false, hasClaim: false, wordKinds: [] };
  it('offers nothing for an empty scan', () => {
    expect(lessonsFor(none)).toEqual([]);
  });
  it('offers ingredient order, then claims, for a label with text only', () => {
    expect(lessonsFor({ ...none, hasText: true }).map((l) => l.id)).toEqual([
      'ingredient-order',
      'front-of-pack-claims',
    ]);
  });
  it('offers the serving and salt lessons when there is a nutrition table', () => {
    const ids = lessonsFor({ ...none, hasNutrition: true }).map((l) => l.id);
    expect(ids.slice(0, 2)).toEqual(['serving-vs-100g', 'salt-vs-sodium']);
  });
  it('puts the words on this label first, even with a nutrition table', () => {
    const table = { ...none, hasText: true, hasNutrition: true };
    const first = (f: Partial<ScanFacts>) => lessonsFor({ ...table, ...f })[0].id;
    expect(first({ wordKinds: ['fat'] })).toBe('types-of-fat');
    expect(first({ wordKinds: ['sugar'] })).toBe('sugar-names');
    expect(first({})).toBe('ingredient-order');
    expect(first({ hasClaim: true, wordKinds: ['sugar'] })).toBe('front-of-pack-claims');
    expect(first({ perServing: true, wordKinds: ['sugar', 'fat'] })).toBe('serving-vs-100g');
  });
  it('drops none of the lessons that fit, has no repeats, and never offers one that is not written', () => {
    const ids = lessonsFor({
      hasText: true,
      hasNutrition: true,
      perServing: true,
      hasClaim: false,
      wordKinds: ['sugar', 'fat'],
    }).map((l) => l.id);
    expect([...ids].sort()).toEqual(
      LESSONS.filter((l) => l.status === 'draft')
        .map((l) => l.id)
        .sort(),
    );
  });
});

describe('sample pack', () => {
  it('is made up, and says so', () => {
    expect(SAMPLE_PACK.brand).toMatch(/made up/i);
  });
  it('has a line for the front, ingredients, serving and nutrition', () => {
    const areas = new Set(SAMPLE_PACK.lines.map((l) => l.area));
    for (const a of ['front', 'ingredients', 'serving', 'nutrition']) expect(areas.has(a as never), a).toBe(true);
  });
  it('explains every line', () => {
    for (const l of SAMPLE_PACK.lines) expect(l.note.length, l.text).toBeGreaterThan(10);
  });
});
