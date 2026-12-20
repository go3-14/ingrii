import { WORD_SOURCES, type IngredientWord } from '../data/words';

/**
 * Short lessons on reading a label. Every statement rests on a source: `evidence` is the exact wording of
 * the regulation. A lesson with no source yet has `status: 'needs-source'` and no body: blank beats wrong.
 * All of it is a draft until a person has checked the wording.
 */
export interface LessonPoint {
  text: string;
  /** Where in the source, such as "Regulation 5(2)(b)". */
  ref: string;
  /** The exact words of the source. */
  evidence: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** One line shown in the list. */
  summary: string;
  minutes: number;
  status: 'draft' | 'needs-source';
  /** Plain sentences, each resting on a source. Empty only while `needs-source`. */
  points: LessonPoint[];
  /** Added to the points: how to use the idea in the app. No claim about food. */
  tryIt: string | null;
  /** The ingredient words of this kind are listed under the lesson. */
  wordKind: IngredientWord['kind'] | null;
}

export const LESSON_SOURCE = WORD_SOURCES.labelling;
const L = 'FSSAI Labelling and Display Regulations, 2020, version IX';

export const LESSONS: Lesson[] = [
  {
    id: 'ingredient-order',
    title: 'Ingredients are listed by weight',
    summary: 'What the order of the list tells you, and what it does not.',
    minutes: 2,
    status: 'draft',
    points: [
      {
        text: 'The first ingredient is the one there is most of by weight (or volume), when the food was made. The last is the least.',
        ref: `${L}, Regulation 5(2)(b)`,
        evidence:
          'The name of ingredients used in the product shall be listed in descending order of their composition by weight or volume, as the case may be at the time of its manufacture',
      },
      {
        text: 'When an ingredient is itself made of several, such as a masala mix, it can be listed with its own ingredients in brackets, in order.',
        ref: `${L}, Regulation 5(2)(e)`,
        evidence:
          '(i) as such, in the list of ingredients, provided that it is immediately accompanied by a list, in brackets, of its ingredients in descending order of proportion (m/m)at the time of manufacture of such compound ingredients',
      },
      {
        text: 'Water that is added has to be listed too, so it takes its place in the order.',
        ref: `${L}, Regulation 5(2)(f)`,
        evidence: 'Added water shall be declared in the list of ingredients',
      },
      {
        text: 'The order shows rank, not amount. When a food is a mixture and the pack emphasises an ingredient in words or pictures, its percentage has to be shown, so look for one. There are exceptions, such as ingredients used as flavouring and pictures that are only a serving suggestion.',
        ref: `${L}, Regulation 5(2)(g)`,
        evidence:
          'The ingoing percentage of an ingredient (including compound ingredients or categories of ingredients), by weight or volume as appropriate, at the time of manufacture, shall be disclosed for foods sold as a mixture or combination where the ingredient: (i) is emphasized as present on the label through words or pictures or graphics … Provided that such disclosures are not required where … the ingredients are used as flavouring agents including spices or condiments or herbs or their extracts or mixed masalas or seasonings … a pictorial representation of a serving suggestion is made for consumer information and use',
      },
    ],
    tryIt: 'Open an example and read its ingredient list from the left. The first name is the largest part by weight.',
    wordKind: null,
  },
  {
    id: 'serving-vs-100g',
    title: 'Per serving or per 100 g?',
    summary: 'Why two packs can look different when they are not.',
    minutes: 2,
    status: 'draft',
    points: [
      {
        text: 'The table gives amounts per 100 g or 100 ml, or for a single-consumption pack, and the share of a day’s amount for one serving.',
        ref: `${L}, Regulation 5(3)(b)`,
        evidence:
          'Nutritional Information per 100g or 100ml or per single consumption pack of the product and per serve percentage (%) contribution to Recommended Dietary Allowance',
      },
      {
        text: 'A serving is the amount people usually eat at one time, or the amount the label itself says, in grams or ml. The label has to say how many servings are in the pack.',
        ref: `${L}, Regulation 5(3)(b)(iv)`,
        evidence:
          '“serving or serve size” means an amount of food customarily consumed per eating occasion or as defined on the label which is expressed in metric unit.',
      },
      {
        text: 'Because each maker sets its own serving, compare two packs per 100 g or 100 ml, which is the same amount on every pack.',
        ref: `${L}, Regulation 5(3)(b)`,
        evidence: 'Nutritional Information per 100g or 100ml or per single consumption pack of the product',
      },
    ],
    tryIt: 'On the results page, switch a pack between “whole pack” and “one serving” and see how the numbers move.',
    wordKind: null,
  },
  {
    id: 'sugar-names',
    title: 'Sugar and its other names',
    summary: 'What counts as sugar, and words that mean it.',
    minutes: 2,
    status: 'draft',
    points: [
      {
        text: '“Sugars” on a nutrition table means all the simple sugars in the food, such as glucose, fructose, maltose, sucrose and lactose. That includes sugars that are in the food naturally.',
        ref: `${L}, Regulation 5(3)(a)(i)`,
        evidence:
          '‘sugars’ means all monosaccharides (glucose, fructose, etc.) and disaccharides (maltose, sucrose, lactose, etc.).',
      },
      {
        text: '“Added sugars” is the part that was put in.',
        ref: `${L}, Regulation 5(3)(a)(ii)`,
        evidence: '‘added sugars’means monosaccharides and disaccharides added to foods and beverages',
      },
      {
        text: 'Plain table sugar may be written just as “Sugar” in the ingredient list.',
        ref: `${L}, Regulation 5(2)(d), class titles`,
        evidence: 'Sucrose Sugar',
      },
    ],
    tryIt: 'Below are the sugar words the app explains. Look for them in an ingredient list.',
    wordKind: 'sugar',
  },
  {
    id: 'types-of-fat',
    title: 'Types of fat',
    summary: 'Total, saturated and trans fat, and the oil names on a pack.',
    minutes: 2,
    status: 'draft',
    points: [
      {
        text: 'Total fat includes saturated, monounsaturated, polyunsaturated and trans fat.',
        ref: `${L}, Regulation 5(3)(a)(iii)`,
        evidence:
          '‘fat’ means total lipids including saturated fat, monounsaturated fat, polyunsaturated fat and trans fat.',
      },
      {
        text: 'Saturated fats are fatty acids without double bonds.',
        ref: `${L}, Regulation 5(3)(a)(iii)(A)`,
        evidence: '‘Saturated fats’ means fatty acids without double bonds.',
      },
      {
        text: 'A pack only has to show saturated fat and trans fat when its total fat is more than 0.5%, so a blank can mean there is very little fat.',
        ref: `${L}, Regulation 5(3)(b)(ii)(C), proviso`,
        evidence: 'saturated fat and trans fat to be given only if total fat content is more than 0.5% in final food.',
      },
      {
        text: 'An edible vegetable oil has to be named by its kind, such as mustard oil or groundnut oil, not just “oil”.',
        ref: `${L}, Regulation 5(2)(d), class titles`,
        evidence: 'Edible vegetable oil Give name of the specific edible oil such as mustard oil, groundnut oil, etc.',
      },
    ],
    tryIt: 'Below are the fat words the app explains. Look for them in an ingredient list.',
    wordKind: 'fat',
  },
  {
    id: 'salt-vs-sodium',
    title: 'Salt and sodium',
    summary: 'Indian labels print sodium. Here is how to turn it into salt.',
    minutes: 2,
    status: 'draft',
    points: [
      {
        text: 'Indian labels give sodium in milligrams, not salt.',
        ref: `${L}, Regulation 5(3)(b)(ii)(D)`,
        evidence: 'Sodium (mg);',
      },
      {
        text: 'The regulation itself pairs the two: 2000 mg of sodium is 5 g of salt. So salt in grams is sodium in mg times 2.5, divided by 1000.',
        ref: `${L}, Regulation 5(3)(b)`,
        evidence: '2000 mg of sodium (5 g salt) requirement for average adult per day',
      },
    ],
    tryIt: 'The nutrition section of the results page shows salt worked out from sodium this way.',
    wordKind: null,
  },
  {
    id: 'front-of-pack-claims',
    title: 'Claims on the front of a pack',
    summary: 'What words such as “no added sugar” are allowed to mean.',
    minutes: 2,
    status: 'needs-source',
    // Not written yet: the rules for claims are in a different regulation that has not been read.
    points: [],
    tryIt: null,
    wordKind: null,
  },
];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);

/** What a scan has, so the results page can offer the lessons that explain it. */
export interface ScanFacts {
  hasText: boolean;
  hasNutrition: boolean;
  /** The table gives amounts per serving only. */
  perServing: boolean;
  /** `kind` of each ingredient word found in the text. */
  wordKinds: IngredientWord['kind'][];
}

/** How many lessons the results page shows at first. The rest are one tap away. */
export const LESSONS_SHOWN = 3;

/**
 * Every lesson that explains something on this scan, with no repeats. Words found on this label come before
 * lessons that fit any label. None is dropped: a fixed cut would hide the same lessons every time.
 */
export function lessonsFor(facts: ScanFacts): Lesson[] {
  const ids: string[] = [];
  if (facts.perServing) ids.push('serving-vs-100g');
  if (facts.wordKinds.includes('sugar')) ids.push('sugar-names');
  if (facts.wordKinds.includes('fat')) ids.push('types-of-fat');
  if (facts.hasText) ids.push('ingredient-order');
  if (facts.hasNutrition) ids.push('serving-vs-100g', 'salt-vs-sodium', 'sugar-names', 'types-of-fat');
  return [...new Set(ids)].map(lessonById).filter((l): l is Lesson => l?.status === 'draft');
}
