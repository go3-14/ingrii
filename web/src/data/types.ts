import type { IndiaAdditive } from './india';

/** Halal ruling as stored in the dataset. `null` means the dataset has no ruling. */
export type HalalStatus = 'halal' | 'doubtful' | 'not-halal';

export interface Additive {
  id: string;
  /** Normalised code: "E" + digits + optional lower-case sub-code letter, e.g. "E150a". */
  code: string;
  name: string;
  info: string | null;
  type: string | null;
  halal: HalalStatus | null;
  risk: string | null;
  bannedIn: string | null;
  /** Known data-quality problems, e.g. "duplicate-code". */
  issues: string[];
  /** Sourced facts, when we have them. Show these, never the unsourced fields above, except `halal` with its warning. */
  india?: IndiaAdditive;
  /** The older data's name, kept so that search still finds it. */
  alsoCalled?: string;
}

export interface Dataset {
  version: string;
  source: string;
  additives: Additive[];
}
