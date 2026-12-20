/**
 * An invented pack for the "tap a line" lesson. Not a real product: the brand says so. Each note only says
 * what a line of this pack shows, using ideas from the lessons.
 */
export interface PackLine {
  id: string;
  area: 'front' | 'ingredients' | 'serving' | 'nutrition';
  /** The line as printed on the pack. */
  text: string;
  /** Lesson that explains it. `null` when none applies. */
  lesson: string | null;
  note: string;
}

export const SAMPLE_PACK = {
  brand: 'Sample Foods (made up)',
  name: 'Golden puffs',
  lines: [
    {
      id: 'claim',
      area: 'front',
      text: 'Baked, not fried',
      lesson: 'front-of-pack-claims',
      note: 'We hold no FSSAI rule for what “baked” has to mean. The table below still shows the fat: 22 g in 100 g.',
    },
    {
      id: 'ingredients',
      area: 'ingredients',
      text: 'Ingredients: Corn Meal, Refined Palmolein, Sugar, Salt, Invert Sugar Syrup, Spices (Chilli, Cumin)',
      lesson: 'ingredient-order',
      note: 'Corn meal comes first, so by weight there is more of it than of anything else in the pack. Salt comes after sugar, so there is less salt than sugar.',
    },
    {
      id: 'oil',
      area: 'ingredients',
      text: 'Refined Palmolein',
      lesson: 'types-of-fat',
      note: 'The oil is named by its kind, as the rules ask for an edible vegetable oil.',
    },
    {
      id: 'sugar-word',
      area: 'ingredients',
      text: 'Invert Sugar Syrup',
      lesson: 'sugar-names',
      note: 'A sugar listed under another name. It adds to the total sugars in the table below.',
    },
    {
      id: 'serving',
      area: 'serving',
      text: 'Serving size 25 g · 2 servings per pack',
      lesson: 'serving-vs-100g',
      note: 'The numbers below are for 100 g. One serving is a quarter of that, and the whole pack is two servings.',
    },
    {
      id: 'sugars',
      area: 'nutrition',
      text: 'Total sugars 5 g · Added sugars 4 g',
      lesson: 'sugar-names',
      note: 'Total sugars include added sugars. Here 4 g of the 5 g was put in.',
    },
    {
      id: 'fat',
      area: 'nutrition',
      text: 'Total fat 22 g · Saturated fat 9 g',
      lesson: 'types-of-fat',
      note: 'Saturated fat is one part of the total fat, so it can never be more than the total.',
    },
    {
      id: 'sodium',
      area: 'nutrition',
      text: 'Sodium 640 mg',
      lesson: 'salt-vs-sodium',
      note: 'Sodium is given, not salt. 640 mg of sodium is about 1.6 g of salt (640 x 2.5 / 1000).',
    },
  ] satisfies PackLine[],
};
