import { describe, expect, it } from 'vitest';
import { emptyValues, type NutritionValues } from '../nutrition/types';
import { CLAIMS, CLAIM_IDS, checkClaim, detectClaims, type ClaimInput } from './claims';
import { ingredientItems } from './ingredients';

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

describe('ingredient lists as packs print them', () => {
  const named = (claim: (typeof CLAIM_IDS)[number], text: string) =>
    checkClaim(claim, input(text)).facts[claim === 'multigrain' ? 1 : 0].value;

  it.each([
    'Ingredients: Rolled Oats, Dates, Almonds. No Added Sugar.',
    'NO ADDED SUGAR\nIngredients: Rolled Oats, Almonds',
    'NO ADDED SUGAR\nRolled Oats, Almonds',
    'Rolled Oats, Almonds. Sugar-free. Without added sugar',
    'Rolled Oats, Unsweetened Cocoa, Honey Flavour',
  ])('does not read a claim as a sugar ingredient: %s', (text) => {
    expect(checkClaim('no-added-sugar', input(text)).status).toBe('not-found');
    expect(named('no-added-sugar', text)).toBe('None');
  });
  it('still finds real sugars next to the claim', () => {
    expect(named('no-added-sugar', 'No Added Sugar. Ingredients: Oats, Jaggery, Rice Syrup')).toBe(
      'Jaggery (2nd), Rice Syrup (3rd)',
    );
    expect(named('no-added-sugar', 'No Added Sugar\nOats, Sugar')).toBe('Sugar (2nd)');
    expect(named('no-added-sugar', 'Chips, Masala Flavour (Sugar, Salt)')).toBe('Sugar in Masala Flavour (2nd)');
  });
  it('keeps "less than 2%" with its words, and not as a percentage', () => {
    const [, item] = ingredientItems('Salt, And Less Than 2% Sugar');
    expect(item).toMatchObject({ name: 'Less Than 2% Sugar', percent: null });
  });
  it('cannot tell from a claim alone', () => {
    expect(checkClaim('no-added-sugar', input('No added sugar')).status).toBe('cannot-tell');
    expect(checkClaim('real-fruit', input('Made with real fruit')).status).toBe('cannot-tell');
  });
  it('gives a place within its own section', () => {
    expect(named('no-added-sugar', 'Noodles: Wheat Flour, Salt. Tastemaker: Salt, Sugar')).toBe(
      'Sugar (2nd in Tastemaker)',
    );
    expect(named('no-added-sugar', 'Oats, Emulsifier: 322, Sugar')).toBe('Sugar (3rd)');
  });

  it.each([
    'Made with real fruit. Ingredients: Sugar, Water, Flavour',
    'Sugar, Water, Acidity Regulator (330), Mango Flavour',
    'Sugar, Added Flavour (Nature Identical Orange)',
    'Sugar, Mango Flavoured Syrup',
    'Sugar, Water. Best before date 12/26',
    'Sugar, Tomato Puree, Lemongrass, Lemon Grass',
    'Sugar, Water. Contains added mango flavours (natural flavouring substances)',
  ])('does not count as fruit: %s', (text) => {
    expect(named('real-fruit', text)).toBe('None');
  });
  it.each([
    ['Apples, Sugar', 'Apples (1st, no percentage printed)'],
    ['Strawberries, Sugar', 'Strawberries (1st, no percentage printed)'],
    ['Oats, Dates', 'Dates (2nd, no percentage printed)'],
    ['Sugar, Real Fruit Pulp (10%)', 'Real Fruit Pulp (2nd, 10%)'],
    ['Wheat Flour, Fruit Filling (Sugar, Mango Pulp 12%)', 'Mango Pulp 12% in Fruit Filling (2nd)'],
    ['Flour, Fruit Filling (20%) (Sugar, Mango (12%))', 'Fruit Filling (2nd, 20%), Mango 12% in Fruit Filling (2nd)'],
    ['Sugar, Masala (Salt 5%, Raisins)', 'Raisins in Masala (2nd, no percentage printed)'],
  ])('counts the fruit, with its own percentage: %s', (text, expected) => {
    expect(named('real-fruit', text)).toBe(expected);
  });

  it('does not count starch, oil or syrup as a grain', () => {
    expect(named('multigrain', 'Maida, Corn Starch, Rice Bran Oil, Corn Syrup, Cornflour, Oil (Palmolein, Corn)')).toBe(
      'None',
    );
    expect(named('multigrain', 'Maida, Corn Meal, Rice Flour (3%)')).toBe(
      'Corn Meal (2nd, no percentage printed), Rice Flour (3rd, 3%)',
    );
  });
  it('takes the first ingredient from after the heading', () => {
    const f = checkClaim('multigrain', input('Multigrain Biscuit. Ingredients: Refined Wheat Flour, Oats'));
    expect(fact(f, 'First ingredient')).toBe('Refined Wheat Flour');
  });
  it('does not count low fat milk or peanut butter as a fat', () => {
    expect(named('baked', 'Low Fat Milk, Peanut Butter, Buttermilk, Butter Flavour')).toBe('None');
    expect(named('baked', 'Cocoa Butter, Milk Fat')).toBe('Cocoa Butter (1st), Milk Fat (2nd)');
  });
});

describe('drinks', () => {
  it('are shown per 100 ml', () => {
    const drink: ClaimInput = {
      text: 'Water',
      nutrition: { basis: '100ml', values: values({ addedSugars: 8 }) },
      pack: {},
    };
    expect(fact(checkClaim('no-added-sugar', drink), 'Added sugars per 100 ml')).toBe('8 g');
    const serving: ClaimInput = {
      text: 'Milk',
      nutrition: { basis: 'serving', values: values({ protein: 6 }) },
      pack: { servingSize: 200, kind: 'drink' },
    };
    expect(fact(checkClaim('high-protein', serving), 'Protein per 100 ml')).toBe('3 g');
  });
});

describe('no added sugar wording', () => {
  it('states what the label shows, not what the rule allows', () => {
    for (const t of ['Sugar, Salt', 'Oats', ''])
      for (const addedSugars of [4, 0, null])
        expect(checkClaim('no-added-sugar', input(t, { addedSugars })).headline).not.toMatch(
          /rule|allow|may not|only if/i,
        );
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
