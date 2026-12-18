export const ALLERGEN_IDS = [
  'gluten',
  'milk',
  'egg',
  'peanut',
  'tree-nuts',
  'soy',
  'sesame',
  'fish',
  'shellfish',
] as const;
export type AllergenId = (typeof ALLERGEN_IDS)[number];

export interface Profile {
  diet: { halal: boolean; vegetarian: boolean; vegan: boolean };
  /** Additive codes the user wants flagged, e.g. "E102". */
  avoid: string[];
  allergens: AllergenId[];
}

export const DEFAULT_PROFILE: Profile = {
  diet: { halal: false, vegetarian: false, vegan: false },
  avoid: [],
  allergens: [],
};

const CODE = /^E\d{3,4}[a-z]?$/;

/** Stored data is external input: rebuild a valid Profile from whatever was saved. */
export function parseProfile(raw: unknown): Profile {
  if (typeof raw !== 'object' || raw === null) return structuredClone(DEFAULT_PROFILE);
  const r = raw as Record<string, unknown>;
  const diet = (typeof r.diet === 'object' && r.diet !== null ? r.diet : {}) as Record<string, unknown>;
  return {
    diet: {
      halal: diet.halal === true,
      vegetarian: diet.vegetarian === true,
      vegan: diet.vegan === true,
    },
    avoid: Array.isArray(r.avoid)
      ? [...new Set(r.avoid.filter((c): c is string => typeof c === 'string' && CODE.test(c)))]
      : [],
    allergens: Array.isArray(r.allergens)
      ? [...new Set(r.allergens.filter((a): a is AllergenId => (ALLERGEN_IDS as readonly unknown[]).includes(a)))]
      : [],
  };
}
