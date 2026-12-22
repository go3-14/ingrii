import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIndex } from '../data/index';
import type { IndiaDataset } from '../data/india';
import type { Dataset } from '../data/types';
import { emptyValues, type NutritionValues } from '../nutrition/types';
import {
  CLAIMS,
  CLAIM_IDS,
  CLAIM_SOURCES,
  checkClaim as check,
  detectClaims,
  type ClaimAnswer,
  type ClaimId,
  type ClaimInput,
} from './claims';
import { ingredientItems } from './ingredients';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'));
const index = buildIndex(read('additives.json') as Dataset, read('additives-india.json') as IndiaDataset);
const checkClaim = (claim: ClaimId, input: ClaimInput) => check(claim, input, index);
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
    expect(checkClaim('no-added-sugar', input(text)).answer).toBe('agrees');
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
    expect(checkClaim('no-added-sugar', input('No added sugar')).answer).toBe('cannot-tell');
    expect(checkClaim('real-fruit', input('Made with real fruit')).answer).toBe('cannot-tell');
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
      'high-protein',
      'baked',
    ]);
    expect(detectClaims('Made with real fruit')).toEqual(['real-fruit']);
  });
  it('finds nothing on plain text', () => {
    expect(detectClaims('Wheat Flour, Sugar, Salt')).toEqual([]);
  });
});

describe('every claim rule', () => {
  it('quotes a rule for every claim but baked, which has none', () => {
    expect(CLAIM_IDS.filter((id) => !CLAIMS[id].statements.length)).toEqual(['baked']);
    expect(Object.keys(CLAIMS).sort()).toEqual([...CLAIM_IDS].sort());
  });
  it('rests every statement on a reference and the regulation’s own words', () => {
    for (const id of CLAIM_IDS) {
      for (const s of CLAIMS[id].statements) {
        expect(s.ref, id).toMatch(/Regulation|Schedule|Chapter|Press release/);
        expect(CLAIM_SOURCES[s.source].url, id).toMatch(/^https:/);
        expect(s.evidence.length, `${id}: ${s.text}`).toBeGreaterThan(10);
      }
    }
  });
  it('never says a claim is false, misleading or wrong', () => {
    const everything = JSON.stringify([
      // The quoted words are FSSAI's: only our own wording is checked here.
      CLAIM_IDS.map((id) => CLAIMS[id].statements.map((x) => x.text)),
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
    expect(f.answer).toBe('agrees');
    expect(fact(f, 'First ingredient')).toBe('Refined Wheat Flour');
    expect(fact(f, 'Other grains named')).toMatch(/Oats.*Ragi/);
  });
  it('says so when no other grain is named', () => {
    const f = checkClaim('multigrain', input('Refined Wheat Flour (Maida), Sugar, Salt'));
    expect(f.answer).toBe('mismatch');
    expect(fact(f, 'Other grains named')).toBe('None');
    expect(fact(f, 'First ingredient')).toBe('Refined Wheat Flour');
  });
  it('cannot tell without an ingredient list', () => {
    expect(checkClaim('multigrain', input('')).answer).toBe('cannot-tell');
  });
  it('does not claim a missing percentage proves anything', () => {
    expect(checkClaim('multigrain', input('Wheat Flour, Oats')).limits.join(' ')).toMatch(/percentage/);
  });
});

describe('no added sugar', () => {
  it('lists the sugar ingredients and the added sugars figure', () => {
    const f = checkClaim('no-added-sugar', input('Wheat Flour, Sugar, Invert Sugar Syrup, Salt', { addedSugars: 4 }));
    expect(f.answer).toBe('mismatch');
    expect(fact(f, 'Sugar ingredients named')).toMatch(/Sugar.*2nd/);
    expect(fact(f, 'Added sugars per 100 g')).toBe('4 g');
  });
  it('finds a sugar from the regulation’s list inside a bracket', () => {
    const f = checkClaim('no-added-sugar', input('Muesli (Oats, Honey), Salt'));
    expect(f.answer).toBe('mismatch');
    expect(fact(f, 'Sugar ingredients named')).toMatch(/Honey/);
  });
  it('finds none when none is named, and says the other conditions cannot be seen', () => {
    const f = checkClaim('no-added-sugar', input('Whole Wheat Flour, Dates, Salt', { addedSugars: 0 }));
    expect(f.answer).toBe('agrees');
    expect(fact(f, 'Sugar ingredients named')).toBe('None');
    expect(f.limits.join(' ')).toMatch(/enzymes/);
  });
  it('treats a printed added-sugars amount as a fact even when no sugar is named', () => {
    expect(checkClaim('no-added-sugar', input('Wheat Flour, Salt', { addedSugars: 2 })).answer).toBe('mismatch');
  });
  it('does not count the “naturally occurring sugars” statement as a sugar ingredient', () => {
    const f = checkClaim('no-added-sugar', input('Dates, Salt. Contains naturally occurring sugars'));
    expect(f.answer).toBe('agrees');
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
    expect(f.answer).toBe('agrees');
    expect(fact(f, 'Fruit named')).toMatch(/Mango Pulp.*2nd.*12%/);
  });
  it('says when a fruit is named with no percentage, without treating that as proof', () => {
    const f = checkClaim('real-fruit', input('Sugar, Mango Pulp, Water'));
    expect(fact(f, 'Fruit named')).toMatch(/no percentage printed/);
    expect(f.limits.join(' ')).toMatch(/exceptions/);
  });
  it('finds no fruit when none is named', () => {
    const f = checkClaim('real-fruit', input('Sugar, Flavour, Colour (102)'));
    expect(f.answer).toBe('mismatch');
    expect(fact(f, 'Fruit named')).toBe('None');
  });
});

describe('baked', () => {
  it('has no rule to compare with, and says so', () => {
    const f = checkClaim('baked', input('Wheat Flour, Palm Oil, Salt', { fat: 20 }));
    expect(f.answer).toBe('cannot-tell');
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
    expect(f.answer).toBe('cannot-tell');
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

describe('each claim agrees, does not match, or cannot be told', () => {
  const none = undefined;
  const cases: [ClaimId, string, Partial<NutritionValues> | undefined, ClaimAnswer][] = [
    ['whole-wheat', 'Whole Wheat Flour (Atta) (60%), Sugar, Palm Oil', none, 'agrees'],
    ['whole-wheat', 'Refined Wheat Flour (Maida) (52%), Sugar, Whole Wheat Flour (12%)', none, 'mismatch'],
    ['whole-wheat', 'Refined Wheat Flour (Maida), Sugar, Salt', none, 'mismatch'],
    ['whole-wheat', 'Wheat Flour, Sugar', none, 'cannot-tell'],
    ['whole-wheat', 'Whole Wheat Flour, Refined Wheat Flour (Maida), Salt', none, 'cannot-tell'],
    // The crumbs come first, but that does not make maida the main flour.
    ['whole-wheat', 'Biscuit Crumbs (Maida, Sugar), Atta', none, 'cannot-tell'],
    ['whole-wheat', 'Noodles (Atta, Maida, Salt), Masala', none, 'cannot-tell'],
    ['multigrain', 'Wheat Flour, Ragi Flour', none, 'agrees'],
    ['multigrain', 'Wheat Flour, Sugar', none, 'mismatch'],
    ['multigrain', 'Wheat Flour, Mixed Grains', none, 'cannot-tell'],
    ['real-fruit', 'Sugar, Mango Pulp', none, 'agrees'],
    ['real-fruit', 'Sugar, Water, Salt', none, 'mismatch'],
    ['real-fruit', '', none, 'cannot-tell'],
    ['fruit-juice', 'Orange Juice, Apple Juice', none, 'agrees'],
    ['fruit-juice', 'Water, Apple Juice Concentrate', none, 'mismatch'],
    ['fruit-juice', 'Reconstituted Orange Juice', none, 'mismatch'],
    ['fruit-juice', 'Orange Juice (not from concentrate)', none, 'agrees'],
    ['fruit-juice', 'Orange Juice, Sugar', none, 'mismatch'],
    ['fruit-juice', '', none, 'cannot-tell'],
    ['no-added-sugar', 'Oats, Almonds', { addedSugars: 0 }, 'agrees'],
    ['no-added-sugar', 'Oats, Sugar', none, 'mismatch'],
    ['no-added-sugar', 'Oats, Chocolate Chunks', none, 'cannot-tell'],
    ['no-added-sugar', '', { addedSugars: 0 }, 'cannot-tell'],
    ['sugar-free', 'Milk', { sugars: 0.5 }, 'agrees'],
    ['sugar-free', 'Milk', { sugars: 0.6 }, 'mismatch'],
    ['sugar-free', 'Milk', none, 'cannot-tell'],
    ['no-preservatives', 'Tomato, Salt, Acidity Regulator (330)', none, 'agrees'],
    ['no-preservatives', 'Tomato, Salt, Preservative (211)', none, 'mismatch'],
    ['no-preservatives', 'Tomato, INS 211', none, 'mismatch'],
    ['no-preservatives', 'Oil, Antioxidant (319)', none, 'cannot-tell'],
    ['no-artificial-colours', 'Sugar, Salt', none, 'agrees'],
    ['no-artificial-colours', 'Sugar, Colour (102)', none, 'mismatch'],
    ['no-artificial-colours', 'Sugar, Colour (150d)', none, 'cannot-tell'],
    ['no-artificial-flavours', 'Sugar, Natural Flavour', none, 'agrees'],
    ['no-artificial-flavours', 'Sugar, Artificial (Vanilla) Flavouring Substances', none, 'mismatch'],
    ['no-artificial-flavours', 'Sugar, Nature Identical Flavouring Substances', none, 'cannot-tell'],
    ['no-artificial-flavours', 'Sugar, Mango Flavour', none, 'cannot-tell'],
    ['no-msg', 'Potato, Salt', none, 'agrees'],
    ['no-msg', 'Potato, Flavour Enhancer (621)', none, 'mismatch'],
    ['no-msg', 'Potato, Flavour Enhancer (627, 631)', none, 'cannot-tell'],
    ['zero-trans-fat', 'Potato, Salt', { transFat: 0.1 }, 'agrees'],
    ['zero-trans-fat', 'Potato, Salt', { transFat: 0.2 }, 'mismatch'],
    ['zero-trans-fat', 'Refined Sunflower Oil', { transFat: 0.8 }, 'agrees'],
    ['zero-trans-fat', '', { transFat: 0.8 }, 'cannot-tell'],
    ['low-fat', 'Milk', { fat: 3 }, 'agrees'],
    ['low-fat', 'Milk', { fat: 3.1 }, 'mismatch'],
    ['low-fat', 'Milk', { protein: 3 }, 'cannot-tell'],
    ['natural', 'Honey', none, 'agrees'],
    ['natural', 'Sugar, Colour (102)', none, 'mismatch'],
    ['natural', 'Sugar, Salt', none, 'cannot-tell'],
    ['baked', 'Potato, Palm Oil', { fat: 20 }, 'cannot-tell'],
    ['high-protein', 'Soya Flour', { protein: 40 }, 'cannot-tell'],
  ];
  it.each(cases)('%s: %s', (id, text, v, answer) => {
    expect(checkClaim(id, input(text, v)).answer).toBe(answer);
  });

  it('high fibre: uses the typed amount, by weight or by energy', () => {
    const fibre = (n: number | null, energy: number | null = 400) =>
      checkClaim('high-fibre', { ...input('Oats', { energy }), fibre: n }).answer;
    expect(fibre(6)).toBe('agrees');
    expect(fibre(3, 90)).toBe('agrees');
    expect(fibre(5)).toBe('mismatch');
    expect(fibre(5, null)).toBe('cannot-tell');
    expect(fibre(null)).toBe('cannot-tell');
  });
  it('uses the limits for liquids for a drink', () => {
    const drink = (fat: number) =>
      checkClaim('low-fat', { text: 'Milk', nutrition: { basis: '100ml', values: values({ fat }) }, pack: {} }).answer;
    expect([drink(1.5), drink(2)]).toEqual(['agrees', 'mismatch']);
  });

  it('never rests on something missing while an ingredient is unknown to us', () => {
    const rests: [ClaimId, string][] = [
      ['whole-wheat', 'Refined Wheat Flour (Maida), Xyzzq'],
      ['multigrain', 'Refined Wheat Flour (Maida), Xyzzq'],
      ['real-fruit', 'Sugar, Xyzzq'],
      ['no-added-sugar', 'Oats, Xyzzq'],
      ['no-preservatives', 'Oats, Xyzzq'],
      ['no-artificial-colours', 'Oats, Xyzzq'],
      ['no-msg', 'Oats, Xyzzq'],
    ];
    for (const [id, text] of rests) {
      const f = checkClaim(id, input(text));
      expect(f.answer, id).toBe('cannot-tell');
      expect(fact(f, 'Not known to us'), id).toBe('Xyzzq');
    }
  });
  it('keeps a colour apart from a flavour, and a preservative apart from what follows it', () => {
    const one =
      'Sugar. Contains permitted synthetic food colour (129) and added flavour (natural flavouring substances)';
    expect(checkClaim('no-artificial-flavours', input(one)).answer).toBe('agrees');
    expect(checkClaim('no-artificial-colours', input(one)).answer).toBe('mismatch');
    const two = checkClaim('no-preservatives', input('Sugar, Preservative (202) and Antioxidant (300)'));
    expect(fact(two, 'Listed as a preservative')).toBe('Potassium sorbate (202)');
  });
  it('reads a claim that lists several things', () => {
    const claim = 'No artificial colours, flavours or preservatives';
    expect(detectClaims(claim)).toEqual(['no-preservatives', 'no-artificial-colours', 'no-artificial-flavours']);
    for (const id of detectClaims(claim)) {
      expect(checkClaim(id, input(`Tomato, Salt. ${claim}`)).answer, id).toBe('agrees');
    }
  });
  it('does not take the claim itself for an ingredient', () => {
    expect(checkClaim('no-preservatives', input('Tomato, Salt. No added preservatives')).answer).toBe('agrees');
    expect(checkClaim('no-artificial-colours', input('Sugar, Salt. No artificial colours')).answer).toBe('agrees');
    expect(checkClaim('no-msg', input('Potato, Salt. No added MSG')).answer).toBe('agrees');
  });
});
