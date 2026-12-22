import { WORD_SOURCES } from '../data/words';

/** The claims we can check, the words that show them and FSSAI's rule for each, with its exact words. */
export const CLAIM_IDS = [
  'whole-wheat',
  'multigrain',
  'real-fruit',
  'fruit-juice',
  'no-added-sugar',
  'sugar-free',
  'no-preservatives',
  'no-artificial-colours',
  'no-artificial-flavours',
  'no-msg',
  'zero-trans-fat',
  'low-fat',
  'high-fibre',
  'high-protein',
  'natural',
  'baked',
] as const;
export type ClaimId = (typeof CLAIM_IDS)[number];

export const CLAIM_SOURCES = {
  claims: {
    short: 'FSSAI',
    title:
      'FSSAI, Food Safety and Standards (Advertising and Claims) Regulations, 2018, compendium version IV (14 December 2022)',
    url: 'https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Advertising_Claims_Regulations_14_12_2022.pdf',
    checked: '2026-12-22',
    note: 'The newest version we found on 22 December 2026.',
  },
  labelling: { ...WORD_SOURCES.labelling, note: undefined as string | undefined },
  standards: { ...WORD_SOURCES.flavourings, note: undefined as string | undefined },
  juice: {
    short: 'FSSAI',
    title: 'Press Information Bureau, “FSSAI directs FBOs to remove claim of 100% Fruit Juices”, 3 June 2024',
    url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2022681',
    checked: '2026-12-22',
    note: 'The government’s press release about the direction, not the direction itself.' as string | undefined,
  },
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
  /**
   * Words that show this claim. `null` when the same words are ordinary in an ingredient list ("whole wheat
   * flour", "low fat milk"), so only the person can say that the front makes the claim.
   */
  pattern: RegExp | null;
  statements: Statement[];
}

const claims = (ref: string, text: string, evidence: string): Statement => ({ source: 'claims', ref, text, evidence });
const labelling = (ref: string, text: string, evidence: string): Statement => ({
  source: 'labelling',
  ref,
  text,
  evidence,
});

const juice = (text: string, evidence: string): Statement => ({
  source: 'juice',
  ref: 'Press release 2022681',
  text,
  evidence,
});
const standards = (ref: string, text: string, evidence: string): Statement => ({
  source: 'standards',
  ref,
  text,
  evidence,
});

/** Regulation 6(3), for every claim that an additive was left out. */
const NOT_ADDED = [
  claims(
    'Regulation 6(3)(a) and (b)',
    'A claim that an additive is not added needs it to be absent from the food and from every ingredient in it, unless it is there naturally.',
    'has not been added to the food or removed from food at the time of manufacture; … is not contained in any ingredient of the food, except where it is naturally present;',
  ),
  claims(
    'Regulation 6(3)(d)',
    'Nor may another additive that does the same job be used in its place.',
    'has not been substituted by another additive giving the food equivalent characteristics.',
  ),
];

export const CLAIMS: Record<ClaimId, ClaimRule> = {
  'whole-wheat': {
    id: 'whole-wheat',
    name: 'Whole wheat or atta',
    pattern: null,
    statements: [
      labelling(
        'Schedule II, 2.6, table of breads (the PDF breaks this cell across lines)',
        'For bread, FSSAI sets how much of the flour must be whole wheat: 75% for “whole wheat bread”, 50% for “wheat” or “brown” bread. We found no such rule for biscuits, noodles or other foods.',
        'Whole Wheat Bread Whole wheat flour (Atta) Whole wheat flour should be at least 75%',
      ),
      claims(
        'Regulation 4(1)',
        'Every claim must be truthful and clear.',
        'Claims must be truthful, unambiguous, meaningful, not misleading and help consumers to comprehend the information provided.',
      ),
    ],
  },
  'fruit-juice': {
    id: 'fruit-juice',
    name: '100% fruit juice',
    pattern: /100\s*%\s*(?:\w+\s+){0,2}juice/i,
    statements: [
      juice(
        'In June 2024 FSSAI told companies to remove “100% fruit juice” from juices made up from water and concentrate.',
        'remove any claim of ‘100% fruit juices’ from the labels and advertisements of reconstituted fruit juices',
      ),
      juice(
        'FSSAI said its claims rules have no provision for a “100%” claim.',
        'according to the Food Safety and Standards (Advertising and Claims) Regulations, 2018, there is no provision for making a ‘100%’ claim',
      ),
      juice(
        'The ingredient list must say “reconstituted” beside a juice made up from concentrate.',
        'the word “reconstituted” must be mentioned against the name of the juice that is reconstituted from the concentrate',
      ),
    ],
  },
  'sugar-free': {
    id: 'sugar-free',
    name: 'Sugar free',
    pattern: /sugar[\s-]*free|zero\s+sugar(?!\s+added)/i,
    statements: [
      claims(
        'Schedule I, item 10 (Sugars), claim “Free”',
        'Sugar free means no more than 0.5 g of sugars per 100 g or 100 ml.',
        '0.5 g of sugars per 100 g for solids or 100 ml for liquids.',
      ),
    ],
  },
  'no-preservatives': {
    id: 'no-preservatives',
    name: 'No preservatives',
    pattern: /(?:no|without|zero)\s+(?:added\s+|artificial\s+)*preservatives?|preservatives?[\s-]*free/i,
    statements: NOT_ADDED,
  },
  'no-artificial-colours': {
    id: 'no-artificial-colours',
    name: 'No artificial colours',
    pattern: /(?:no|without|zero)\s+(?:added\s+|artificial\s+|synthetic\s+)*colou?rs?/i,
    statements: NOT_ADDED,
  },
  'no-artificial-flavours': {
    id: 'no-artificial-flavours',
    name: 'No artificial flavours',
    pattern:
      /(?:no|without|zero)\s+(?:added\s+)?(?:artificial|synthetic)\s+(?:colou?rs?\s*(?:or|and|&|,)\s*)?flavou?rs?/i,
    statements: [
      standards(
        'Chapter 3, 3.3.1(1)(iii)',
        'Artificial flavouring means flavouring that has not been found in natural foods.',
        'Artificial flavouring substances means those substances which have not been identified in natural products intended for human consumption',
      ),
      standards(
        'Chapter 3, 3.3.1(1)(ii)',
        'Nature-identical flavouring is a separate group: made or separated by a chemical process, but the same as something found in nature.',
        'Nature-identical flavouring substances means substances chemically isolated from aromatic rawmaterials or obtained synthetically; they are chemically identical to substances present in natural products',
      ),
      ...NOT_ADDED,
    ],
  },
  'no-msg': {
    id: 'no-msg',
    name: 'No MSG',
    pattern: /(?:no|without|zero)\s+(?:added\s+)?(?:msg|monosodium\s+glutamate)|msg[\s-]*free/i,
    statements: NOT_ADDED,
  },
  'zero-trans-fat': {
    id: 'zero-trans-fat',
    name: 'Zero trans fat',
    pattern: /(?:no|zero|0\s*%?|free\s+(?:from|of))\s*trans[\s-]*fats?|trans[\s-]*fats?[\s-]*free/i,
    statements: [
      claims(
        'Schedule I, item 6 (Trans fat), claim “Free”',
        'Trans fat free means less than 0.2 g per 100 g or 100 ml. For edible oils and fats the limit is 1 g.',
        'The food contains less than 0.2 g trans fat per 100 g for solids or 100 ml for liquids. Provided that for edible oils/fats: 1 g per 100 g or 100 ml of edible oils or fats',
      ),
    ],
  },
  'low-fat': {
    id: 'low-fat',
    name: 'Low fat',
    pattern: null,
    statements: [
      claims(
        'Schedule I, item 2 (Fat), claim “Low”',
        'Low fat means no more than 3 g of fat per 100 g, or 1.5 g per 100 ml of a drink.',
        '3 g of fat per 100 g for solids, or 1.5 g of fat per 100 ml for liquids.',
      ),
    ],
  },
  'high-fibre': {
    id: 'high-fibre',
    name: 'High fibre',
    pattern: /(?:high\s+(?:in\s+)?|rich\s+in\s+)(?:dietary\s+)?fib(?:re|er)|fib(?:re|er)[\s-]*rich/i,
    statements: [
      claims(
        'Schedule I, item 14 (Dietary fibre), claim “High or Rich”',
        'High fibre means at least 6 g per 100 g, or 3 g per 100 ml of a drink, or 3 g per 100 kcal.',
        '6 g of fibre per 100 g for solids; or 3 g of fibre per 100 ml for liquids; or 3 g of fibre per 100 kcal.',
      ),
    ],
  },
  natural: {
    id: 'natural',
    name: 'Natural',
    pattern: null,
    statements: [
      claims(
        'Regulation 9(2) and Schedule V, item 1(a)',
        '“Natural” may describe a single food from a plant, animal, micro-organism or mineral, with nothing added.',
        'A single food, derived from a recognised source viz., plant, animal, microorganism or mineral and to which nothing has been added',
      ),
      claims(
        'Regulation 9(2) and Schedule V, item 1(c)',
        'A food made of several ingredients may not be called “natural”. It may say “made from natural ingredients” if every ingredient meets the rule.',
        'Composite foods shall not themselves be described directly or by implication as “natural” but such foods may be described as “made from natural ingredients” if all the ingredients or food additives meet the criteria',
      ),
    ],
  },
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
