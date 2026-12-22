import { describe, expect, it } from 'vitest';
import type { Additive } from '../data/types';
import { findAllergens, flagAdditive } from './flags';
import { DEFAULT_PROFILE, parseProfile, type Profile } from './profile';

const additive = (over: Partial<Additive>): Additive => ({
  id: 'x',
  code: 'E100',
  name: 'Test',
  info: null,
  type: null,
  halal: null,
  risk: null,
  bannedIn: null,
  issues: [],
  ...over,
});
const profile = (over: Partial<Profile>): Profile => ({ ...structuredClone(DEFAULT_PROFILE), ...over });

describe('flagAdditive', () => {
  it('flags nothing for an empty profile', () => {
    expect(flagAdditive(additive({ halal: 'not-halal' }), DEFAULT_PROFILE)).toEqual({ level: 'none', reasons: [] });
  });
  it('avoids anything on the avoid list', () => {
    expect(flagAdditive(additive({ code: 'E102' }), profile({ avoid: ['E102'] })).level).toBe('avoid');
  });
  it('avoids not-halal and checks doubtful only when halal is on', () => {
    const halal = profile({ diet: { halal: true, vegetarian: false, vegan: false } });
    expect(flagAdditive(additive({ halal: 'not-halal' }), halal).level).toBe('avoid');
    expect(flagAdditive(additive({ halal: 'doubtful' }), halal).level).toBe('check');
    expect(flagAdditive(additive({ halal: 'halal' }), halal).level).toBe('none');
    expect(flagAdditive(additive({ halal: null }), halal).level).toBe('none');
  });
  it('keeps the strongest level and every reason', () => {
    const p = profile({ avoid: ['E100'], diet: { halal: true, vegetarian: false, vegan: false } });
    const f = flagAdditive(additive({ halal: 'doubtful' }), p);
    expect(f.level).toBe('avoid');
    expect(f.reasons).toEqual(['On your avoid list', 'Halal status doubtful']);
  });
});

describe('findAllergens', () => {
  it('finds only the allergens the user selected', () => {
    const text = 'Wheat flour, skimmed milk powder, soya lecithin. May contain peanuts.';
    expect(findAllergens(text, ['gluten', 'peanut']).map((h) => h.id)).toEqual(['gluten', 'peanut']);
    expect(findAllergens(text, [])).toEqual([]);
  });
  it('matches whole words only', () => {
    expect(findAllergens('buckwheat noodles, eggplant, soyuz', ['gluten', 'egg', 'soy'])).toEqual([]);
  });
  it('does not treat cocoa butter as milk', () => {
    expect(findAllergens('sugar, cocoa butter, cocoa mass', ['milk'])).toEqual([]);
  });
  it('keeps the word as written on the label', () => {
    expect(findAllergens('Contains MILK solids', ['milk'])[0].word).toBe('MILK');
  });
  it('finds the phrase "tree nuts" from a pack\u2019s own allergen statement', () => {
    const text = 'May contain Traces of Peanut and Tree Nuts.';
    expect(findAllergens(text, ['tree-nuts']).map((h) => h.word)).toEqual(['Tree Nuts']);
  });
  it('does not treat shea nut or coconut as tree nuts', () => {
    expect(findAllergens('Vegetable Oils (Shea Nut/Coconut Fruit)', ['tree-nuts'])).toEqual([]);
  });
});

describe('parseProfile', () => {
  it('falls back to defaults for junk', () => {
    expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
    expect(parseProfile('nope')).toEqual(DEFAULT_PROFILE);
    expect(parseProfile({ diet: 5, avoid: 'E102', allergens: 7 })).toEqual(DEFAULT_PROFILE);
  });
  it('keeps valid values and drops invalid ones', () => {
    const p = parseProfile({
      diet: { halal: true, vegan: 'yes' },
      avoid: ['E102', 'E102', 'bad', 5, 'E150a'],
      allergens: ['milk', 'dust', 'milk'],
    });
    expect(p.diet).toEqual({ halal: true, vegetarian: false, vegan: false });
    expect(p.avoid).toEqual(['E102', 'E150a']);
    expect(p.allergens).toEqual(['milk']);
  });
});
