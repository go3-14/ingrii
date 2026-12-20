import { describe, expect, it } from 'vitest';
import { guideInVideo } from './image';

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
