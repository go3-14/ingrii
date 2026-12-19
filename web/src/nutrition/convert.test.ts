import { describe, expect, it } from 'vitest';
import { saltFromSodium, sodiumFromSalt } from './convert';

describe('salt and sodium', () => {
  it('turns UK salt in g into sodium in mg', () => {
    expect(sodiumFromSalt(1.5)).toBeCloseTo(600);
    expect(sodiumFromSalt(0)).toBe(0);
  });
  it('turns sodium in mg into salt in g', () => {
    expect(saltFromSodium(600)).toBeCloseTo(1.5);
  });
  it('round-trips', () => {
    expect(saltFromSodium(sodiumFromSalt(2.3))).toBeCloseTo(2.3);
  });
});
