import type { Additive } from '../data/types';
import { ALLERGEN_IDS, type AllergenId, type Profile } from './profile';

export type FlagLevel = 'avoid' | 'check' | 'none';
export interface Flag {
  level: FlagLevel;
  reasons: string[];
}

/**
 * Compares one additive with the user's profile. Only facts the dataset holds are used:
 * the avoid list and the halal field. Vegetarian/vegan are not evaluated until the data has those fields.
 */
export function flagAdditive(a: Additive, p: Profile): Flag {
  const reasons: string[] = [];
  let level: FlagLevel = 'none';
  const rank: Record<FlagLevel, number> = { none: 0, check: 1, avoid: 2 };
  const raise = (to: FlagLevel, why: string) => {
    reasons.push(why);
    if (rank[to] > rank[level]) level = to;
  };
  if (p.avoid.includes(a.code)) raise('avoid', 'On your avoid list');
  if (p.diet.halal && a.halal === 'not-halal') raise('avoid', 'Not halal');
  if (p.diet.halal && a.halal === 'doubtful') raise('check', 'Halal status doubtful');
  return { level, reasons };
}

export const ALLERGENS: Record<AllergenId, { label: string; words: string[] }> = {
  gluten: {
    label: 'Gluten',
    words: ['gluten', 'wheat', 'rye', 'barley', 'oats', 'spelt', 'semolina', 'maida', 'atta'],
  },
  milk: {
    label: 'Milk',
    words: [
      'milk',
      'cream',
      'butterfat',
      'buttermilk',
      'cheese',
      'whey',
      'casein',
      'caseinate',
      'lactose',
      'ghee',
      'curd',
      'yoghurt',
      'yogurt',
    ],
  },
  egg: { label: 'Egg', words: ['egg', 'eggs', 'albumin', 'albumen', 'ovalbumin', 'lysozyme'] },
  peanut: { label: 'Peanut', words: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'arachis'] },
  'tree-nuts': {
    label: 'Tree nuts',
    words: [
      // The words a pack prints in its own allergen statement.
      'tree nut',
      'tree nuts',
      'almond',
      'almonds',
      'cashew',
      'cashews',
      'hazelnut',
      'hazelnuts',
      'walnut',
      'walnuts',
      'pistachio',
      'pistachios',
      'pecan',
      'pecans',
      'macadamia',
    ],
  },
  soy: { label: 'Soy', words: ['soy', 'soya', 'soybean', 'soybeans'] },
  sesame: { label: 'Sesame', words: ['sesame', 'tahini', 'gingelly'] },
  fish: { label: 'Fish', words: ['fish', 'anchovy', 'anchovies', 'cod', 'salmon', 'tuna'] },
  shellfish: {
    label: 'Shellfish',
    words: ['shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'crustaceans', 'mollusc', 'molluscs', 'oyster', 'squid'],
  },
};

export interface AllergenHit {
  id: AllergenId;
  label: string;
  /** The word as it appears on the label. */
  word: string;
}

/** Keyword search of the label text. A hint only: the label itself is the authority. */
export function findAllergens(text: string, wanted: readonly AllergenId[]): AllergenHit[] {
  const hits: AllergenHit[] = [];
  for (const id of ALLERGEN_IDS) {
    if (!wanted.includes(id)) continue;
    const { label, words } = ALLERGENS[id];
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
    const m = re.exec(text);
    if (m) hits.push({ id, label, word: m[0] });
  }
  return hits;
}
