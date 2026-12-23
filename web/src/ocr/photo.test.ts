import { describe, expect, it } from 'vitest';
import { problemIn, type Grey } from './photo';

const W = 640;
const H = 480;
type Paint = (x: number, y: number) => number;
const photo = (paint: Paint): Grey => {
  const data = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data[y * W + x] = Math.max(0, Math.min(255, paint(x, y)));
  return { width: W, height: H, data };
};
/** Marks about the size of printed letters, 40 dark on 200 light. */
const print: Paint = (x, y) => (x % 20 < 6 && y % 28 < 16 ? 40 : 200);
/** Averages over a box, as moving or missing focus does. */
const smear =
  (paint: Paint, across: number, down: number): Paint =>
  (x, y) => {
    let sum = 0;
    for (let i = -across; i <= across; i++) for (let j = -down; j <= down; j++) sum += paint(x + i + 100, y + j + 140);
    return sum / ((2 * across + 1) * (2 * down + 1));
  };
const glow =
  (paint: Paint, size: number): Paint =>
  (x, y) =>
    paint(x, y) + 400 * Math.exp(-((x - W / 2) ** 2 + (y - H / 2) ** 2) / (2 * size ** 2));

describe('problemIn', () => {
  it('has nothing to say about a sharp photo', () => expect(problemIn(photo(print))).toBeNull());
  it('notices print that is out of focus', () => expect(problemIn(photo(smear(print, 8, 8)))).toBe('blurry'));
  it('notices a photo shaken in one direction only', () => {
    expect(problemIn(photo(smear(print, 9, 0)))).toBe('blurry');
    expect(problemIn(photo(smear(print, 0, 11)))).toBe('blurry');
  });
  it('accepts a sharp pack in front of a blurred background', () => {
    const behind = smear(print, 8, 8);
    expect(problemIn(photo((x, y) => (x < W / 2 ? print(x, y) : behind(x, y))))).toBeNull();
  });
  it('notices a reflection', () => expect(problemIn(photo(glow(print, 70)))).toBe('glare'));
  it('does not take white paper for a reflection', () => {
    const page: Paint = (x, y) => (x > 200 && x < 450 && y > 100 && y < 400 ? print(x, y) : 255);
    expect(problemIn(photo(page))).toBeNull();
    expect(problemIn(photo((x, y) => (print(x, y) === 200 ? 255 : 40)))).toBeNull();
  });
  it('leaves an empty or tiny photo to the reader', () => {
    expect(problemIn(photo(() => 128))).toBeNull();
    expect(problemIn({ width: 10, height: 10, data: new Uint8Array(100) })).toBeNull();
  });
});
