import { describe, expect, it } from 'vitest';
import { emptyValues, type NutritionValues } from '../nutrition/types';
import { CLAIMS, CLAIM_IDS, checkClaim, detectClaims, ingredientItems, type ClaimInput } from './claims';

const values = (v: Partial<NutritionValues>): NutritionValues => ({ ...emptyValues(), ...v });
const input = (text: string, v?: Partial<NutritionValues>, pack: ClaimInput['pack'] = {}): ClaimInput => ({
  text,
  nutrition: v ? { basis: '100g', values: values(v) } : null,
  pack,
});
const fact = (f: ReturnType<typeof checkClaim>, label: string) => f.facts.find((x) => x.label === label)?.value;

describe('ingredientItems', () => {
  it('splits at the top level only and reads the percentage', () => {
    const items = ingredientItems('Ingredients: Wheat Flour (Atta) (60%), Sugar, Masala (Salt, Chilli)');
    expect(items.map((i) => i.name)).toEqual(['Wheat Flour', 'Sugar', 'Masala']);
    expect(items[0].percent).toBe(60);
    expect(items[1].percent).toBeNull();
  });
  it('skips a section heading', () => {
    expect(ingredientItems('Noodles: Refined Wheat Flour, Salt')[0].name).toBe('Refined Wheat Flour');
  });
  it('gives nothing for empty text', () => {
    expect(ingredientItems('  ')).toEqual([]);
  });
});

describe('detectClaims', () => {
  it('finds the words of each claim on a label', () => {
    expect(detectClaims('Multi-grain goodness. No added sugar. Baked, not fried. High in protein')).toEqual([
      'multigrain',
      'no-added-sugar',
      'baked',
      'high-protein',
    ]);
    expect(detectClaims('Made with real fruit')).toEqual(['real-fruit']);
  });
  it('finds nothing on plain text', () => {
    expect(detectClaims('Wheat Flour, Sugar, Salt')).toEqual([]);
  });
});

describe('every claim rule', () => {
  it('has the five claims from the plan', () => {
    expect(CLAIM_IDS).toEqual(['multigrain', 'no-added-sugar', 'real-fruit', 'baked', 'high-protein']);
  });
  it('rests every statement on a reference and the regulation’s own words', () => {
    for (const id of CLAIM_IDS) {
      for (const s of CLAIMS[id].statements) {
        expect(s.ref, id).toMatch(/Regulation|Schedule/);
        expect(s.evidence.length, `${id}: ${s.text}`).toBeGreaterThan(10);
      }
    }
  });
  it('never says a claim is false, misleading or wrong', () => {
    const everything = JSON.stringify([
      CLAIM_IDS.map((id) => CLAIMS[id]),
      CLAIM_IDS.map((id) =>
        checkClaim(id, input('Sugar, Honey, Oats, Mango Pulp, Palm Oil', { protein: 3, addedSugars: 5 })),
      ),
    ]);
    expect(everything).not.toMatch(
      /\b(false|misleading|lie|lying|fake|cheat|deceiv\w*|illegal|unsafe|dangerous|healthy|unhealthy)\b/i,
    );
  });
});

describe('multigrain', () => {
  it('names the first ingredient and any grains other than wheat', () => {
    const f = checkClaim('multigrain', input('Refined Wheat Flour (Maida), Oats, Ragi Flour, Salt'));
    expect(f.status).toBe('found');
    expect(fact(f, 'First ingredient')).toBe('Refined Wheat Flour');
    expect(fact(f, 'Other grains named')).toMatch(/Oats.*Ragi/);
  });
  it('says so when no other grain is named', () => {
    const f = checkClaim('multigrain', input('Refined Wheat Flour (Maida), Sugar, Salt'));
    expect(f.status).toBe('not-found');
    expect(fact(f, 'Other grains named')).toBe('None');
    expect(fact(f, 'First ingredient')).toBe('Refined Wheat Flour');
  });
  it('cannot tell without an ingredient list', () => {
    expect(checkClaim('multigrain', input('')).status).toBe('cannot-tell');
  });
  it('does not claim a missing percentage proves anything', () => {
    expect(checkClaim('multigrain', input('Wheat Flour, Oats')).limits.join(' ')).toMatch(/percentage/);
  });
});

describe('no added sugar', () => {
  it('lists the sugar ingredients and the added sugars figure', () => {
    const f = checkClaim('no-added-sugar', input('Wheat Flour, Sugar, Invert Sugar Syrup, Salt', { addedSugars: 4 }));
    expect(f.status).toBe('found');
    expect(fact(f, 'Sugar ingredients named')).toMatch(/Sugar.*2nd/);
    expect(fact(f, 'Added sugars per 100 g')).toBe('4 g');
  });
  it('finds a sugar from the regulation’s list inside a bracket', () => {
    const f = checkClaim('no-added-sugar', input('Muesli (Oats, Honey), Salt'));
    expect(f.status).toBe('found');
    expect(fact(f, 'Sugar ingredients named')).toMatch(/Honey/);
  });
  it('finds none when none is named, and says the other conditions cannot be seen', () => {
    const f = checkClaim('no-added-sugar', input('Whole Wheat Flour, Dates, Salt', { addedSugars: 0 }));
    expect(f.status).toBe('not-found');
    expect(fact(f, 'Sugar ingredients named')).toBe('None');
    expect(f.limits.join(' ')).toMatch(/enzymes/);
  });
  it('treats a printed added-sugars amount as a fact even when no sugar is named', () => {
    expect(checkClaim('no-added-sugar', input('Wheat Flour, Salt', { addedSugars: 2 })).status).toBe('found');
  });
  it('does not count the “naturally occurring sugars” statement as a sugar ingredient', () => {
    const f = checkClaim('no-added-sugar', input('Dates, Salt. Contains naturally occurring sugars'));
    expect(f.status).toBe('not-found');
    expect(fact(f, 'Statement “contains naturally occurring sugars”')).toBe('On the label');
  });
  it('leaves added sugars not listed when the table has no figure, never zero', () => {
    const f = checkClaim('no-added-sugar', input('Dates, Salt', { sugars: 30 }));
    expect(fact(f, 'Added sugars per 100 g')).toBe('Not listed');
  });
});

describe('real fruit', () => {
  it('shows the fruit named, its place in the list, and a printed percentage', () => {
    const f = checkClaim('real-fruit', input('Sugar, Mango Pulp (12%), Water'));
    expect(f.status).toBe('found');
    expect(fact(f, 'Fruit named')).toMatch(/Mango Pulp.*2nd.*12%/);
  });
  it('says when a fruit is named with no percentage, without treating that as proof', () => {
    const f = checkClaim('real-fruit', input('Sugar, Mango Pulp, Water'));
    expect(fact(f, 'Fruit named')).toMatch(/no percentage printed/);
    expect(f.limits.join(' ')).toMatch(/exceptions/);
  });
  it('finds no fruit when none is named', () => {
    const f = checkClaim('real-fruit', input('Sugar, Flavour, Colour (102)'));
    expect(f.status).toBe('not-found');
    expect(fact(f, 'Fruit named')).toBe('None');
  });
});

describe('baked', () => {
  it('has no rule to compare with, and says so', () => {
    const f = checkClaim('baked', input('Wheat Flour, Palm Oil, Salt', { fat: 20 }));
    expect(f.status).toBe('cannot-tell');
    expect(CLAIMS.baked.statements).toEqual([]);
    expect(f.limits.join(' ')).toMatch(/no meaning for “baked”/);
  });
  it('shows the fat and oil ingredients and total fat', () => {
    const f = checkClaim('baked', input('Wheat Flour, Refined Palmolein, Butter', { fat: 20 }));
    expect(fact(f, 'Fat or oil ingredients named')).toMatch(/Palmolein.*Butter/);
    expect(fact(f, 'Total fat per 100 g')).toBe('20 g');
  });
  it('shows none when no fat is named', () => {
    expect(fact(checkClaim('baked', input('Wheat Flour, Salt')), 'Fat or oil ingredients named')).toBe('None');
  });
});

describe('high protein', () => {
  it('shows protein per 100 g and per serving, and says the daily amount is not held', () => {
    const f = checkClaim('high-protein', input('Soy Flour', { protein: 20, energy: 400 }, { servingSize: 30 }));
    expect(f.status).toBe('cannot-tell');
    expect(fact(f, 'Protein per 100 g')).toBe('20 g');
    expect(fact(f, 'Protein per serving')).toBe('6 g');
    expect(f.headline).toMatch(/not in the documents we hold/);
  });
  it('shows protein as not listed, never zero', () => {
    const f = checkClaim('high-protein', input('Soy Flour', { energy: 400 }));
    expect(fact(f, 'Protein per 100 g')).toBe('Not listed');
    expect(fact(f, 'Protein per serving')).toBe('Not listed');
  });
  it('copes with no nutrition table', () => {
    expect(fact(checkClaim('high-protein', input('Soy Flour')), 'Protein per 100 g')).toBe('Not listed');
  });
});
