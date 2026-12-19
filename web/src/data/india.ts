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

export type SourceKey = 'additives' | 'labelling' | 'standards' | 'packs' | 'euSpecifications' | 'fao';

export interface LabelWarning {
  /** Wording the pack must carry, as written in the regulation. */
  text: string;
  when: string;
  source: 'labelling';
  /** Where in the source. */
  ref: string;
}

export interface About {
  /** One plain sentence or two: what it is. */
  text: string;
  /** Key of `IndiaDataset.madeFrom`. `null` when the source does not say, or it depends on the type: never guess. */
  madeFrom: string | null;
  /** Key of `IndiaDataset.sources`. */
  source: SourceKey;
  ref: string;
  /** Links to the exact documents, when the source is a collection. */
  urls?: string[];
}

export interface IndiaAdditive {
  /** The app's key: "E" + INS number. Unique. Roman-numeral variants share one entry. */
  code: string;
  /** The number as Indian packs print it. */
  ins: string;
  name: string;
  variants: { ins: string; name: string }[];
  /** `null` until someone has written and sourced it. Every additive seen on a pack has one. */
  about: About | null;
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
  sources: Record<SourceKey, DataSource>;
  packsChecked: number;
  foodGroups: Record<string, string>;
  /** What each job means, in plain words. */
  jobs: Record<string, string>;
  madeFrom: Record<string, string>;
  /** The answer when `madeFrom` is unclear: the pack itself must say. */
  vegMark: { text: string; source: 'labelling'; ref: string };
  additives: IndiaAdditive[];
}
