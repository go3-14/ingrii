/**
 * The India-first additive data (`public/data/additives-india.json`): what FSSAI's own documents say, and
 * what Indian packs print. Built by `scripts/build-india-additives.py`; do not edit the JSON by hand.
 */
export interface DataSource {
  title: string;
  url: string;
  /** Date the facts were taken from the source. */
  checked: string;
}

export interface LabelWarning {
  /** Wording the pack must carry, as written in the regulation. */
  text: string;
  when: string;
  source: 'labelling';
  /** Where in the source. */
  ref: string;
}

export interface IndiaAdditive {
  /** The app's key: "E" + INS number. Unique. Roman-numeral variants share one entry. */
  code: string;
  /** The number as Indian packs print it. */
  ins: string;
  name: string;
  variants: { ins: string; name: string }[];
  /** Jobs printed next to this number on Indian packs, most common first. Keys of `IndiaDataset.jobs`. */
  jobs: string[];
  /** Source: `additives`. Being listed is not a verdict on health, and limits and conditions apply. */
  fssai: {
    /** On FSSAI's list for all food categories, apart from the exceptions it names. */
    generalUse: boolean;
    /** Food groups whose tables list it. Keys of `IndiaDataset.foodGroups`. At least one food in the group. */
    foodGroups: string[];
  };
  labelWarnings: LabelWarning[];
  /** Source: `packs`. `null` when we have not seen it on a pack yet, which does not mean it is not used. */
  seenOnPacks: { count: number; foods: string[] } | null;
}

export interface IndiaDataset {
  schemaVersion: 1;
  dataVersion: string;
  sources: Record<'additives' | 'labelling' | 'packs', DataSource>;
  packsChecked: number;
  foodGroups: Record<string, string>;
  /** What each job means, in plain words. */
  jobs: Record<string, string>;
  additives: IndiaAdditive[];
}
