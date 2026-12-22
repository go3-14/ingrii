import type { DataSource } from './india';

/**
 * Ingredient words that people may not know, explained in plain English. Each line rests on an official
 * definition: `evidence` is the exact wording. FSSAI comes first, then EU or US law where FSSAI has no
 * definition. Say what a thing is, never whether it is good or bad.
 */
export interface IngredientWord {
  id: string;
  /** How the word is shown. */
  term: string;
  kind: 'flour and starch' | 'sugar' | 'fat' | 'milk and cocoa' | 'flavouring' | 'protein' | 'nutrient' | 'other';
  /** Spellings found on packs. Matched whole, ignoring case. */
  pattern: string;
  text: string;
  source: keyof typeof WORD_SOURCES;
  ref: string;
  evidence: string;
}

const FSSAI = 'https://stg-old.fssai.gov.in/upload/uploadfiles/files';
const REGULATIONS = 'FSSAI, Food Safety and Standards (Food Products Standards and Food Additives) Regulations, 2011';
const checked = '2026-12-19';

export const WORD_SOURCES = {
  fats: {
    short: 'FSSAI',
    title: `${REGULATIONS}, Chapter 2.2, version 5 (1 August 2025)`,
    url: `${FSSAI}/Chapter%202_2_Fats_oils%20and%20fat%20emulsions.pdf`,
    checked,
  },
  cereals: {
    short: 'FSSAI',
    title: `${REGULATIONS}, Chapter 2.4, version 4 (7 May 2025)`,
    url: `${FSSAI}/Chapter%202_4_Cereals_and_Cereal_products.pdf`,
    checked,
  },
  flavourings: {
    short: 'FSSAI',
    title: `${REGULATIONS}, Chapter 3, version 4 (1 August 2025)`,
    url: `${FSSAI}/Chapter%203_Substances%20added%20to%20food(1).pdf`,
    checked,
  },
  dairy: {
    short: 'FSSAI',
    title: `${REGULATIONS}, Chapter 2.1, version 3 (7 May 2025)`,
    url: `${FSSAI}/Chapter%202_1_Dairy_products_and_analogues.pdf`,
    checked: '2026-12-22',
  },
  otherFoods: {
    short: 'FSSAI',
    title: `${REGULATIONS}, Chapter 2.11`,
    url: `${FSSAI}/12_%20Chapter%202_11%20(Other%20food%20product%20and%20%20ingredients).pdf`,
    checked: '2026-12-22',
  },
  labelling: {
    short: 'FSSAI',
    title: 'FSSAI, Food Safety and Standards (Labelling and Display) Regulations, 2020, version IX (4 December 2026)',
    url: 'https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf',
    checked,
  },
  euSugars: {
    short: 'EU law',
    title: 'Council Directive 2001/111/EC on sugars, as first published',
    url: 'https://eur-lex.europa.eu/eli/dir/2001/111/oj',
    checked,
  },
  euCocoa: {
    short: 'EU law',
    title: 'Directive 2000/36/EC on cocoa and chocolate products, as first published',
    url: 'https://eur-lex.europa.eu/eli/dir/2000/36/oj',
    checked,
  },
  usFoodCode: {
    short: 'US food code',
    title: 'US Code of Federal Regulations, title 21 (food and drugs)',
    url: 'https://www.ecfr.gov/current/title-21',
    checked,
  },
} satisfies Record<string, DataSource & { short: string }>;

export const WORDS: IngredientWord[] = [
  {
    id: 'maida',
    term: 'Maida (refined wheat flour)',
    kind: 'flour and starch',
    pattern: 'refined wheat flour(?:\\s*\\(maida\\))?|maida',
    text: 'Wheat flour with the bran and germ removed.',
    source: 'cereals',
    ref: 'Maida (Refined wheat flour)',
    evidence: 'in which the bran and germ are essentially removed',
  },
  {
    id: 'atta',
    term: 'Atta (wheat flour)',
    kind: 'flour and starch',
    pattern: '(?:whole )?wheat flour \\(atta\\)|atta',
    text: 'Flour made by grinding clean wheat.',
    source: 'cereals',
    ref: 'Wheat Flour (Atta)',
    evidence: 'the product obtained exclusively by milling or grinding of clean wheat',
  },
  {
    // After atta, so that "Whole wheat flour (atta)" is read as one name.
    id: 'whole-wheat-flour',
    term: 'Whole wheat flour',
    kind: 'flour and starch',
    pattern: 'whole ?wheat flour',
    text: 'Wheat ground into flour with all its natural parts kept in the same proportions.',
    source: 'usFoodCode',
    ref: '21 CFR 137.200',
    evidence: 'The proportions of the natural constituents of such wheat, other than moisture, remain unaltered',
  },
  {
    id: 'modified-starch',
    term: 'Modified starch',
    kind: 'flour and starch',
    pattern: '(?:modified (?:food |maize |corn |potato |tapioca )?starch(?:es)?|food starch[ -]modified)',
    text: 'Starch that has been treated, for example with an acid, to change how it behaves in food.',
    source: 'usFoodCode',
    ref: '21 CFR 172.892',
    evidence: 'to accomplish the intended physical or technical effect',
  },
  {
    id: 'maize-starch',
    term: 'Maize starch (corn starch)',
    kind: 'flour and starch',
    pattern: '(?:maize|corn) ?starch',
    text: 'The starch taken from maize (corn).',
    source: 'cereals',
    ref: '2.4.7',
    evidence: 'Maize starch (or Corn starch) means the starch obtained from maize',
  },
  {
    id: 'maltodextrin',
    term: 'Maltodextrin',
    kind: 'flour and starch',
    pattern: 'malto-?dextrins?',
    text: 'Starch, such as corn or potato starch, broken down into shorter chains of glucose. It is not sweet.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1444',
    evidence: 'a nonsweet nutritive saccharide polymer that consists of D-glucose units',
  },
  {
    id: 'invert-sugar',
    term: 'Invert sugar (invert syrup)',
    kind: 'sugar',
    pattern: 'invert(?:ed)? (?:sugar )?syrup|invert(?:ed)? sugar',
    text: 'Ordinary sugar split into glucose and fructose. It is a form of sugar.',
    source: 'euSugars',
    ref: 'Annex, part A, point 6',
    evidence:
      'sucrose that has been partly inverted via hydrolysis, in which the invert sugar content (fructose/dextrose',
  },
  {
    id: 'liquid-glucose',
    term: 'Liquid glucose (glucose syrup)',
    kind: 'sugar',
    pattern: 'liquid glucose|glucose syrup|corn syrup',
    text: 'A syrup of sugars, usually made by breaking down starch.',
    source: 'euSugars',
    ref: 'Annex, part A, point 7',
    evidence: 'aqueous solution of nutritive saccharides obtained from starch',
  },
  {
    id: 'dextrose',
    term: 'Dextrose',
    kind: 'sugar',
    pattern: 'dextrose',
    text: 'Another name for glucose, a form of sugar.',
    source: 'labelling',
    ref: 'Ingredient class titles, item 10',
    evidence: 'Dextrose or Glucose',
  },
  {
    id: 'malt-extract',
    term: 'Malt extract',
    kind: 'sugar',
    pattern: 'malt(?:ed)? (?:barley )?extract',
    text: 'A sweet, thick liquid made by soaking malted grains, such as barley, in water.',
    source: 'cereals',
    ref: 'Malt extract',
    evidence: 'the product prepared by digesting with water, sound malted grains, of cereals (such as barley',
  },
  {
    id: 'palm-oil',
    term: 'Palm oil',
    kind: 'fat',
    pattern: '(?:refined )?palm oil',
    text: 'Oil pressed or extracted from the flesh of the oil palm fruit.',
    source: 'fats',
    ref: 'Palm oil',
    evidence: 'the oil obtained from fleshy mesocarp of fruits of the oil palm',
  },
  {
    id: 'palmolein',
    term: 'Palmolein',
    kind: 'fat',
    pattern: '(?:refined )?palm ?olein(?: oil)?',
    text: 'The liquid part of palm oil.',
    source: 'fats',
    ref: 'Palmolein',
    evidence: 'Palmolein means the liquid fraction obtained by fractionation of palm oil',
  },
  {
    id: 'hydrogenated-fat',
    term: 'Hydrogenated fat (such as vanaspati)',
    kind: 'fat',
    pattern: '(?:partially )?hydrogenated (?:edible )?(?:vegetable )?(?:oils?|fats?)|vanaspati',
    text: 'Vegetable oil treated with hydrogen. Check the trans fat line in the nutrition table.',
    source: 'fats',
    ref: 'Vanaspati',
    evidence: 'Vanaspati means any refined edible vegetable oil or oils, subjected to a process of hydrogenation',
  },
  {
    id: 'interesterified-fat',
    term: 'Interesterified fat',
    kind: 'fat',
    pattern: 'inter-?esterified (?:edible )?(?:vegetable )?(?:oils?|fats?)',
    text: 'Oil or fat whose structure has been rearranged to change how it melts.',
    source: 'fats',
    ref: '2.2.2',
    evidence: 'a change in the physical properties like melting point',
  },
  {
    id: 'fractionated-fat',
    term: 'Fractionated fat',
    kind: 'fat',
    pattern: 'fractionated (?:edible )?(?:vegetable )?(?:oils?|fats?)',
    text: 'Fat separated into parts that melt at different temperatures. Only some of the parts are used.',
    source: 'fats',
    ref: 'Palm stearin, as an example',
    evidence: 'Palm Stearin means the high melting fraction obtained by fractionation of palm oil',
  },
  {
    id: 'milk-solids',
    term: 'Milk solids',
    kind: 'milk and cocoa',
    pattern: 'milk solids?',
    text: 'A general name for ingredients made only from milk.',
    source: 'labelling',
    ref: 'Ingredient class titles, item 15',
    evidence: 'All milk and milk products derived solely from milk',
  },
  {
    id: 'cocoa-solids',
    term: 'Cocoa solids',
    kind: 'milk and cocoa',
    pattern: 'cocoa solids?',
    text: 'A general name for cocoa ingredients, such as cocoa mass and cocoa powder.',
    source: 'labelling',
    ref: 'Ingredient class titles, item 16',
    evidence: 'Cocoa bean, Cocoa nib, Cocoa mass',
  },
  {
    id: 'cocoa-butter',
    term: 'Cocoa butter',
    kind: 'milk and cocoa',
    pattern: 'cocoa butter',
    text: 'The fat taken from cocoa beans. It contains no dairy butter.',
    source: 'euCocoa',
    ref: 'Annex I, part A, point 1',
    evidence: 'the fat obtained from cocoa beans',
  },
  {
    id: 'natural-flavour',
    term: 'Natural flavouring',
    kind: 'flavouring',
    pattern: 'natural flavou?r(?:ing)?s?(?: substances?)?',
    text: 'Flavouring taken from natural materials by physical processes only.',
    source: 'flavourings',
    ref: '3.3.1 (1)(i)',
    evidence: 'obtained exclusively by physical processes from vegetables',
  },
  {
    id: 'nature-identical-flavour',
    term: 'Nature-identical flavouring',
    kind: 'flavouring',
    // Some packs print "natural identical".
    pattern: 'natur(?:e|al)[ -]identical(?: flavou?r(?:ing)?s?(?: substances?)?)?',
    text: 'Flavouring made or separated by a chemical process, but chemically the same as one found in nature.',
    source: 'flavourings',
    ref: '3.3.1 (1)(ii)',
    evidence: 'they are chemically identical to substances present in natural products',
  },
  {
    id: 'artificial-flavour',
    term: 'Artificial flavouring',
    kind: 'flavouring',
    // Packs put the flavour in the middle: "Artificial (Vanilla) Flavouring Substances".
    pattern: 'artificial(?: ?\\([^()]{1,40}\\))? flavou?r(?:ing)?s?(?: substances?)?',
    text: 'Flavouring that has not been found in natural foods.',
    source: 'flavourings',
    ref: '3.3.1 (1)(iii)',
    evidence: 'those substances which have not been identified in natural products',
  },
  {
    id: 'vanillin',
    term: 'Vanillin',
    kind: 'flavouring',
    pattern: '(?:ethyl )?vanillin',
    text: 'A flavouring substance. US food law lists vanillin and ethyl vanillin among synthetic flavourings.',
    source: 'usFoodCode',
    ref: '21 CFR 182.60',
    evidence: 'Synthetic flavoring substances and adjuvants',
  },
  {
    id: 'whey',
    term: 'Whey (whey powder)',
    kind: 'milk and cocoa',
    pattern: 'whey(?: powder| solids?)?(?! protein)',
    text: 'The liquid left when milk is curdled to make cheese. Whey powder is that liquid, dried.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1979',
    evidence: 'the liquid substance obtained by separating the coagulum from milk, cream, or skim milk in cheesemaking',
  },
  {
    id: 'caseinate',
    term: 'Caseinate (such as sodium caseinate)',
    kind: 'milk and cocoa',
    pattern: '(?:(?:sodium|calcium|potassium|ammonium) )?caseinates?',
    text: 'A dry product made from casein, a milk protein, treated with a neutralising agent.',
    source: 'dairy',
    ref: 'Edible Caseinate',
    evidence:
      'the dry product obtained by reaction of edible casein or casein curd coagulum with food grade neutralising agents',
  },
  {
    id: 'soy-protein',
    term: 'Soy protein (isolate or concentrate)',
    kind: 'protein',
    pattern: '(?:soya?|soybean) protein(?: (?:isolates?|concentrates?))?|isolated soya? protein',
    text: 'Soybeans with most of the oil, water and carbohydrate taken out. An isolate is over 90% protein when dry.',
    source: 'cereals',
    ref: '2.4.20',
    evidence:
      'the reduction or removal from soybeans of the major non-protein constituents (water, oil, carbohydrates)',
  },
  {
    id: 'niacin',
    term: 'Niacin',
    kind: 'nutrient',
    pattern: 'niacin',
    text: 'Also called nicotinic acid. It is added as a nutrient.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1530',
    evidence: 'The ingredient is used as a nutrient supplement',
  },
  {
    id: 'ferrous-fumarate',
    term: 'Ferrous fumarate',
    kind: 'nutrient',
    pattern: 'ferrous fumarate',
    text: 'A compound of iron, added as a nutrient.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1307d',
    evidence: 'the ingredient is used in food as a nutrient supplement',
  },
  {
    id: 'baking-powder',
    term: 'Baking powder',
    kind: 'other',
    pattern: 'baking powder',
    text: 'A mix of baking soda (500), an acid and a filler such as starch. It gives off gas when baked, so dough rises.',
    source: 'otherFoods',
    ref: '2.11.1',
    evidence: 'a combination capable, under conditions of baking, of yielding carbon dioxide',
  },
  {
    id: 'iodised-salt',
    term: 'Iodised salt',
    kind: 'nutrient',
    pattern: 'iodi[sz]ed (?:table )?salt',
    text: 'Salt with iodine added.',
    source: 'usFoodCode',
    ref: '21 CFR 100.155',
    evidence: 'the name of salt for human food use to which iodide has been added',
  },
  {
    id: 'caffeine',
    term: 'Caffeine',
    kind: 'other',
    pattern: 'caffeine',
    text: 'When a maker adds caffeine, the pack must say "CONTAINS CAFFEINE".',
    source: 'labelling',
    ref: 'Declarations, added caffeine',
    evidence: 'CONTAINS CAFFEINE',
  },
  {
    id: 'stevia',
    term: 'Stevia',
    kind: 'other',
    pattern: 'stevia(?: (?:leaf|leaves|extract))*',
    text: 'A plant. The sweetener called steviol glycosides (960) is taken from its leaves.',
    source: 'flavourings',
    ref: 'Steviol glycosides from Stevia rebaudiana Bertoni',
    evidence: 'The product is obtained from the leaves of Stevia rebaudiana Bertoni',
  },
  {
    id: 'caramel-colour',
    term: 'Caramel colour',
    kind: 'other',
    pattern: 'caramel colou?rs?',
    text: 'A brown colour made by heating carbohydrates such as sugars. There are four types, and the code says which.',
    source: 'flavourings',
    ref: 'Caramel',
    evidence: 'It shall be of four types',
  },
  {
    id: 'wheat-gluten',
    term: 'Wheat gluten',
    kind: 'protein',
    pattern: '(?:vital )?wheat gluten',
    text: 'The main protein in wheat, separated from the flour.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1322',
    evidence: 'Wheat gluten (CAS Reg. No. 8002-80-0) is the principal protein component of wheat',
  },
  {
    id: 'hydrolysed-vegetable-protein',
    term: 'Hydrolysed vegetable protein',
    kind: 'protein',
    pattern: 'hydroly[sz]ed (?:vegetable|plant|groundnut|peanut|soya?|wheat|maize|corn) proteins?|HVP',
    text: 'Plant protein that has been broken down. The name does not say which plant it came from.',
    source: 'usFoodCode',
    ref: '21 CFR 102.22',
    evidence: 'are not acceptable because they do not identify the food source of the protein',
  },
  {
    id: 'yeast-extract',
    term: 'Yeast extract',
    kind: 'protein',
    pattern: 'yeast extracts?(?: powder)?',
    text: 'The soluble part of broken-up yeast cells, made into a paste or powder.',
    source: 'usFoodCode',
    ref: '21 CFR 184.1983',
    evidence: 'concentration of the solubles of mechanically ruptured cells of a selected strain of yeast',
  },
];

const BY_ID = new Map(WORDS.map((w) => [w.id, w]));
export const wordById = (id: string): IngredientWord | undefined => BY_ID.get(id);

export interface WordMatch {
  word: IngredientWord;
  /** Offsets into the scanned text. */
  start: number;
  end: number;
}

// Labels wrap lines anywhere, so a space in a pattern stands for any run of white space.
const loosen = (pattern: string) =>
  pattern.replace(/\[ -\]| \?| /g, (m) => (m === '[ -]' ? '[\\s-]+' : m === ' ?' ? '\\s*' : '\\s+'));

const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${WORDS.map((w) => `(${loosen(w.pattern)})`).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
);

/** Every explained word in the text, in order. */
export function findWords(text: string): WordMatch[] {
  return [...text.matchAll(PATTERN)].map((m) => ({
    word: WORDS[m.slice(1).findIndex((g) => g !== undefined)],
    start: m.index,
    end: m.index + m[0].length,
  }));
}
