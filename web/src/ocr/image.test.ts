import { describe, expect, it } from 'vitest';
import { enhancePixels, guideInVideo } from './image';

describe('guideInVideo', () => {
  it('maps the guide to the whole video when the box has the same shape', () => {
    expect(guideInVideo({ w: 1000, h: 500 }, { w: 200, h: 100 }, { x: 0, y: 0, w: 1, h: 1 })).toEqual({
      x: 0,
      y: 0,
      w: 1000,
      h: 500,
    });
  });
  it('accounts for the sides cropped by object-fit: cover', () => {
    // A 1000x500 video in a square box: the middle 500x500 is visible.
    const r = guideInVideo({ w: 1000, h: 500 }, { w: 100, h: 100 }, { x: 0, y: 0, w: 1, h: 1 });
    expect(r).toEqual({ x: 250, y: 0, w: 500, h: 500 });
  });
  it('narrows to the guide frame', () => {
    const r = guideInVideo({ w: 1000, h: 500 }, { w: 200, h: 100 }, { x: 0.1, y: 0.2, w: 0.8, h: 0.5 });
    expect(r).toEqual({ x: 100, y: 100, w: 800, h: 250 });
  });
});

describe('enhancePixels', () => {
  const px = (...vals: number[]) => new Uint8ClampedArray(vals.flatMap((v) => [v, v, v, 255]));
  it('stretches a dull image to the full range', () => {
    const data = px(...Array.from({ length: 100 }, (_, i) => 100 + (i % 2 ? 20 : 0)));
    enhancePixels(data);
    expect(Math.min(...data.filter((_, i) => i % 4 === 0))).toBe(0);
    expect(Math.max(...data.filter((_, i) => i % 4 === 0))).toBe(255);
  });
  it('turns colour into grey', () => {
    const data = new Uint8ClampedArray([200, 30, 30, 255, 10, 200, 10, 255, 255, 255, 255, 255, 0, 0, 0, 255]);
    enhancePixels(data);
    for (let i = 0; i < data.length; i += 4) expect(data[i]).toBe(data[i + 1]);
  });
  it('leaves a flat image alone instead of amplifying noise', () => {
    const data = px(120, 121, 120, 121);
    enhancePixels(data);
    expect([...data].filter((_, i) => i % 4 === 0)).toEqual([120, 121, 120, 121]);
  });
});
