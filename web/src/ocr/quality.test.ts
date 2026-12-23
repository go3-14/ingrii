import { describe, expect, it } from 'vitest';
import { found, readAnyWayUp } from './quality';

const LABEL = 'Ingredients: Sugar, Salt, Milk';

describe('found', () => {
  it('counts different food words on a label', () => {
    expect(found(LABEL, 'label')).toBe(4);
    expect(found('sugar sugar SUGAR', 'label')).toBe(1);
    expect(found('', 'label')).toBe(0);
  });
  it('counts values in a nutrition table', () => {
    expect(found('Per 100 g\nProtein (g) 6.5\nTotal fat (g) 20', 'nutrition')).toBe(2);
  });
});

describe('readAnyWayUp', () => {
  const reader = (texts: Record<number, string>) => {
    const tried: number[] = [];
    return { tried, read: async (d: number) => (tried.push(d), { text: texts[d] ?? '', parts: [] }) };
  };
  it('reads once when the photo is the right way up', async () => {
    const r = reader({ 0: LABEL });
    expect((await readAnyWayUp(r.read, 'label')).text).toBe(LABEL);
    expect(r.tried).toEqual([0]);
  });
  it('turns a sideways photo and stops when it finds enough', async () => {
    const r = reader({ 0: 'ragus', 90: LABEL });
    expect((await readAnyWayUp(r.read, 'label')).text).toBe(LABEL);
    expect(r.tried).toEqual([0, 90]);
  });
  it('keeps the best reading when none has enough, and the first when all are equal', async () => {
    expect((await readAnyWayUp(reader({ 0: 'x', 270: 'sugar, salt' }).read, 'label')).text).toBe('sugar, salt');
    expect((await readAnyWayUp(reader({ 0: 'first', 90: 'second' }).read, 'label')).text).toBe('first');
  });
});
