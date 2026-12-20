import { WORD_SOURCES } from '../data/words';
import { nutritionFacts, type PackDetails } from '../nutrition/facts';
import type { NutritionReading } from '../nutrition/types';
import { findItems, ingredientItems, type Hit, type WordSearch } from './ingredients';

/**
 * Claim check: the claim on the front of a pack, set beside the rule and the facts on the label.
 * It states facts and never says a claim is wrong. Where the sources do not give a rule, or a label cannot
 * show what the rule needs, the finding says so. Every statement carries the regulation's exact words.
 */
export const CLAIM_IDS = ['multigrain', 'no-added-sugar', 'real-fruit', 'baked', 'high-protein'] as const;
export type ClaimId = (typeof CLAIM_IDS)[number];

export const CLAIM_SOURCES = {
  claims: {
    short: 'FSSAI',
    title:
      'FSSAI, Food Safety and Standards (Advertising and Claims) Regulations, 2018, compendium version IV (14 December 2022)',
    url: 'https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Advertising_Claims_Regulations_14_12_2022.pdf',
    checked: '2026-12-19',
    note: 'The newest compendium found. A later one may exist: not checked.',
  },
  labelling: { ...WORD_SOURCES.labelling, note: undefined as string | undefined },
};

export interface Statement {
  text: string;
  source: keyof typeof CLAIM_SOURCES;
  /** Where in the source. */
  ref: string;
  /** The exact words, as the source prints them. Separate pieces are joined with " … ". */
  evidence: string;
}

export interface ClaimRule {
  id: ClaimId;
  name: string;
  /** Words on a label that show this claim. */
  pattern: RegExp;
  statements: Statement[];
}

const claims = (ref: string, text: string, evidence: string): Statement => ({ source: 'claims', ref, text, evidence });
const labelling = (ref: string, text: string, evidence: string): Statement => ({
  source: 'labelling',
  ref,
  text,
  evidence,
});

export const CLAIMS: Record<ClaimId, ClaimRule> = {
  multigrain: {
    id: 'multigrain',
    name: 'Multigrain',
    pattern: /multi[\s-]?grains?/i,
    statements: [
      labelling(
        'Labelling and Display Regulations, version IX, table of breads and its notes',
        'For bread, FSSAI sets a minimum amount of the special ingredient for a name such as “multigrain”: 20% (10% in the first year of enforcement), worked out on 100 g of flour.',
        'The Minimum amount of Specialty Ingredient in case of Multigrain Bread shall be minimum 10% in the 1st year of enforcement and thereafter it shall be 20%. … The calculation of specialty ingredient is on 100g flour basis.',
      ),
      labelling(
        'Labelling and Display Regulations, version IX, table of breads (the PDF breaks this cell across lines)',
        'For multigrain bread the special ingredient is grains other than wheat.',
        'Multigrain Bread … Minimum 20% should be grai … ns other than wheat',
      ),
    ],
  },
  'no-added-sugar': {
    id: 'no-added-sugar',
    name: 'No added sugar',
    pattern: /(?:no|without|zero)\s+added\s+sugars?|no\s+sugars?\s+added/i,
    statements: [
      claims(
        'Regulation 6(1)(a)(i)',
        'A claim of no added sugar may be made only if no sugars of any type have been added, such as sucrose, glucose, honey, molasses or corn syrup.',
        'no sugars of any type have been added to the food (Examples: sucrose, glucose, honey, molasses, corn syrup, etc.);',
      ),
      claims(
        'Regulation 6(1)(a)(ii)',
        'The food must also contain no ingredient that itself contains sugars, such as jams, jellies, sweetened chocolate or sweetened fruit pieces.',
        'the food contains no ingredients that contain sugars as an ingredient (Examples: jams, jellies, sweetened chocolate, sweetened fruit pieces, etc.);',
      ),
      claims(
        'Regulation 6(1)(a)(iii)',
        'Nor may it contain an ingredient that stands in for added sugars, such as non-reconstituted concentrated fruit juice or dried fruit paste.',
        'the food contains no ingredients containing sugars that substitute for added sugars (Examples: non-reconstituted concentrated fruit juice, dried fruit paste, etc.);',
      ),
      claims(
        'Regulation 6(1)(b)',
        'Where sugars are naturally in the food, the claim may still be made if the label says “CONTAINS NATURALLY OCCURRING SUGARS”.',
        'Claims regarding the non-addition of sugars to a food may also be made, where sugars are naturally present in the food, and in such case the following indication shall also appear on the label. … CONTAINS NATURALLY OCCURRING SUGARS',
      ),
    ],
  },
  'real-fruit': {
    id: 'real-fruit',
    name: 'Real fruit',
    pattern: /real\s+fruits?/i,
    statements: [
      claims(
        'Regulation 9(2) and Schedule V, item 4',
        'A label may use “real”, “genuine” or “authentic” only if it also explains in what way its quality is justified, and why the word is used.',
        'These terms may be used only if the label or advertisement also clarify in what way the overall quality is tangibly justified and why the particular term has been used.',
      ),
      labelling(
        'Labelling and Display Regulations, version IX, Regulation 5(2)(g)',
        'When a food is a mixture and its pack emphasises an ingredient in words or pictures, the percentage has to be shown. There are exceptions, such as ingredients used as flavouring and pictures that are only a serving suggestion.',
        'The ingoing percentage of an ingredient (including compound ingredients or categories of ingredients), by weight or volume as appropriate, at the time of manufacture, shall be disclosed for foods sold as a mixture or combination where the ingredient: (i) is emphasized as present on the label through words or pictures or graphics … Provided that such disclosures are not required where … the ingredients are used as flavouring agents including spices or condiments or herbs or their extracts or mixed masalas or seasonings … a pictorial representation of a serving suggestion is made for consumer information and use',
      ),
    ],
  },
  // The documents we hold give no meaning for this word, so there is nothing to quote.
  baked: { id: 'baked', name: 'Baked', pattern: /\bbaked\b/i, statements: [] },
  'high-protein': {
    id: 'high-protein',
    name: 'High protein',
    pattern: /high\s+(?:in\s+)?protein|protein[\s-]?rich|rich\s+in\s+protein/i,
    statements: [
      claims(
        'Schedule I, item 11 (Protein), claims “Rich” and “High”',
        'FSSAI’s level for “high” or “rich” in protein is 20% of the recommended daily amount per 100 g of a solid food or per serving, and 10% per 100 ml of a liquid or per 100 kcal.',
        '20 per cent. of Recommended Dietary Allowance per 100 g for solids … 10 per cent. of Recommended Dietary Allowance per 100 ml for liquids … 10 per cent. of Recommended Dietary Allowance per 100 kcal … 20 per cent. of Recommended Dietary Allowance per serving',
      ),
      claims(
        'Regulation 2(1)(n) and its explanation',
        'The recommended daily amount is the one in ICMR’s tables for Indians, which depends on life stage and sex. We do not hold it.',
        'recommended dietary allowances values as provided in current Indian Council of Medical Research Nutrient Requirements and Recommended Dietary Allowances for Indians shall be applicable … in a particular life stage and gender group',
      ),
    ],
  },
};

/** The claims whose words appear in this text, in the order of `CLAIM_IDS`. */
export function detectClaims(text: string): ClaimId[] {
  return CLAIM_IDS.filter((id) => CLAIMS[id].pattern.test(text));
}

const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13 ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
  return `${n}${suffix}`;
};

const FLAVOUR = String.raw`\bflavou?r(?:s|ings?)?\b|\bessences?\b|\baromas?\b|\bcolou?r(?:s|ings?)?\b`;
const search = (words: RegExp, notIn: string, evenIn?: RegExp): WordSearch => ({
  words,
  notIn: new RegExp(notIn, 'i'),
  evenIn,
});

const SUGARS = search(
  /\b(?:(?<!(?:sorbitol|maltitol|polydextrose)\s)syrups?|liquid glucose|malt extract|concentrated (?:\w+ )*juice|juice concentrate|(?:dried fruit|date) paste|sweetened|sugars?(?!\s+(?:alcohol|substitute|replacer))|sucrose|glucose|fructose|dextrose|maltose|lactose|honey|jaggery|molasses|jams?|jell(?:y|ies))\b/i,
  FLAVOUR,
  /\b(?:sugars?|syrups?|sucrose|glucose|fructose|dextrose|maltose|lactose)\b/i,
);
const GRAINS = search(
  /\b(?:oats?|ragi|jowar|sorghum|bajra|millets?|maize|corn|barley|rye|rice|quinoa|amaranth|buckwheat)\b/i,
  // Starch, oil and syrup are made from a grain, but are not the grain.
  `${FLAVOUR}|starch|\\boils?\\b|syrup|dextrin|dextrose|glucose|sugar|sweetener|\\bfats?\\b`,
);
const FRUITS = search(
  /\b(?:fruits?|mango(?:e?s)?|apples?(?!\s+cider)|oranges?|grapes?|bananas?|(?:straw|blue|rasp|cran|black|goose|mul)?berr(?:y|ies)|pineapples?|guavas?|lemons?(?!\s*grass)|limes?|pomegranates?|papayas?|li(?:tchi|chi)s?|lychees?|peach(?:es)?|pears?|cherr(?:y|ies)|apricots?|figs?|dates|date\s+(?:paste|syrup|pur[eé]e|powder)|raisins?|sultanas?|prunes?|plums?|kiwis?|jackfruits?|blackcurrants?)\b/i,
  `${FLAVOUR}|\\bflavou?red\\b`,
  /\b(?:pulp|pur[eé]e|juice)\b/i,
);
const FATS = search(
  /\b(?:palm\s*olein|palmolein|oils?|(?<!\b(?:low|non|reduced|zero|no|full)[\s-])fats?(?![\s-]*free)|ghee|(?<!\b(?:peanut|nut|almond)\s)butter(?!\s*(?:milk|scotch))|margarine|shortening|vanaspati)\b/i,
  FLAVOUR,
);
const NATURAL_SUGARS = /contains\s+naturally\s+occurring\s+sugars?/i;

/** "Sugar (2nd)", "Mango Pulp 12% in Fruit Filling (2nd)", "Sugar (4th in Tastemaker)". */
function describe({ item, within }: Hit, withPercent: boolean): string {
  const top = within ?? item;
  const share = item.percent !== null ? `${item.percent}%` : 'no percentage printed';
  const notes = [
    top.place && `${ordinal(top.place)}${top.section ? ` in ${top.section}` : ''}`,
    withPercent && !(within && item.percent !== null) && share,
  ].filter(Boolean);
  const name = within
    ? `${item.name}${withPercent && item.percent !== null ? ` ${share}` : ''} in ${within.name}`
    : item.name;
  return notes.length ? `${name} (${notes.join(', ')})` : name;
}

const list = (h: Hit[], withPercent = false) => (h.length ? h.map((x) => describe(x, withPercent)).join(', ') : 'None');

const grams = (n: number | null) => {
  if (n === null) return 'Not listed';
  const shown = Math.round(n * 10) / 10;
  return shown === 0 && n > 0 ? 'under 0.1 g' : `${shown} g`;
};

export interface ClaimInput {
  /** The ingredient list as read or typed. */
  text: string;
  nutrition: NutritionReading | null;
  pack: PackDetails;
}

export type ClaimStatus = 'found' | 'not-found' | 'cannot-tell';

export interface ClaimFinding {
  claim: ClaimId;
  /** What the label shows about what the claim is about. Not a verdict on the claim. */
  status: ClaimStatus;
  headline: string;
  facts: { label: string; value: string }[];
  /** What a label cannot show, or what we do not hold. */
  limits: string[];
}

/** Sets a claim beside the facts on the label. It never says the claim is right or wrong. */
export function checkClaim(claim: ClaimId, input: ClaimInput): ClaimFinding {
  const facts = input.nutrition ? nutritionFacts(input.nutrition, input.pack) : null;
  const items = ingredientItems(input.text);
  const hasText = items.length > 0;
  const drink = input.pack.kind === 'drink' || (!input.pack.kind && input.nutrition?.basis === '100ml');
  const per = drink ? 'per 100 ml' : 'per 100 g';
  const finding = (
    status: ClaimStatus,
    headline: string,
    rows: [string, string][],
    limits: string[],
  ): ClaimFinding => ({ claim, status, headline, facts: rows.map(([label, value]) => ({ label, value })), limits });

  switch (claim) {
    case 'multigrain': {
      const grains = findItems(items, GRAINS);
      const status: ClaimStatus = !hasText ? 'cannot-tell' : grains.length ? 'found' : 'not-found';
      return finding(
        status,
        !hasText
          ? 'There is no ingredient list to look at.'
          : grains.length
            ? 'The ingredient list names grains other than wheat. It does not show how much of each.'
            : 'The ingredient list names no grain other than wheat.',
        [
          ['First ingredient', items[0]?.name ?? 'Not listed'],
          ['Other grains named', hasText ? list(grains, true) : 'Not listed'],
        ],
        [
          'FSSAI sets a minimum for multigrain bread only. We hold no rule for the word on other foods.',
          'Most packs print no percentage for each ingredient, and a missing percentage does not show that a rule was not met.',
        ],
      );
    }
    case 'no-added-sugar': {
      const statement = NATURAL_SUGARS.test(input.text);
      const named = findItems(items, SUGARS);
      const added = facts?.per100.addedSugars ?? null;
      const status: ClaimStatus =
        named.length || (added !== null && added > 0) ? 'found' : hasText || added === 0 ? 'not-found' : 'cannot-tell';
      const rows: [string, string][] = [
        ['Sugar ingredients named', hasText ? list(named) : 'Not listed'],
        [`Added sugars ${per}`, grams(added)],
      ];
      if (statement) rows.push(['Statement “contains naturally occurring sugars”', 'On the label']);
      return finding(
        status,
        status === 'cannot-tell'
          ? 'There is no ingredient list or added sugars amount to look at.'
          : [
              !hasText
                ? 'There is no ingredient list to look at.'
                : named.length
                  ? 'The ingredient list names the sugar ingredients below.'
                  : 'We found no sugar ingredient in the list.',
              added === null
                ? 'No added sugars amount is listed.'
                : `The nutrition table lists ${added === 0 ? 'no added sugars' : 'added sugars'}.`,
            ].join(' '),
        rows,
        [
          'Our list of sugar words is short, so one we do not know may be missing.',
          'The rule also bars sugars released from starch by enzymes and ingredients that contain sugars. A label cannot show those.',
        ],
      );
    }
    case 'real-fruit': {
      const fruit = findItems(items, FRUITS);
      const status: ClaimStatus = !hasText ? 'cannot-tell' : fruit.length ? 'found' : 'not-found';
      return finding(
        status,
        !hasText
          ? 'There is no ingredient list to look at.'
          : fruit.length
            ? 'The ingredient list names fruit. The rule asks for a percentage where a pack emphasises an ingredient.'
            : 'No fruit is named in the ingredient list.',
        [['Fruit named', hasText ? list(fruit, true) : 'Not listed']],
        [
          'Our list of fruit words is short, so a fruit we do not know may be missing.',
          'The percentage rule has exceptions, so a missing percentage does not show that one was required.',
          'The rule for “real” asks the label to explain itself, which we cannot read from the ingredient list.',
        ],
      );
    }
    case 'baked': {
      return finding(
        'cannot-tell',
        'There is no rule to set beside “baked”, so here are the facts the label gives about fat.',
        [
          ['Fat or oil ingredients named', hasText ? list(findItems(items, FATS)) : 'Not listed'],
          [`Total fat ${per}`, grams(facts?.per100.fat ?? null)],
        ],
        ['The FSSAI documents we hold give no meaning for “baked”. A label does not show how a food was cooked.'],
      );
    }
    case 'high-protein': {
      const per100 = facts?.per100.protein ?? null;
      const perServing = facts?.perServing.protein ?? null;
      return finding(
        'cannot-tell',
        'The rule counts protein as a share of the recommended daily amount. That amount is not in the documents we hold, so we can’t say whether this meets it.',
        [
          [`Protein ${per}`, grams(per100)],
          [
            'Protein per serving',
            per100 === null ? 'Not listed' : perServing === null ? 'Needs a serving size' : grams(perServing),
          ],
        ],
        ['The daily amount depends on age and sex, and a label does not say who the food is for.'],
      );
    }
  }
}
