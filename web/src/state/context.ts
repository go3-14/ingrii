import { createContext, useContext } from 'react';
import type { Profile } from '../analysis/profile';
import type { ClaimId } from '../claims/claims';
import type { AdditiveIndex } from '../data/index';
import type { PackDetails } from '../nutrition/facts';
import type { Addition } from './additions';
import type { Doubts } from '../nutrition/doubts';
import type { NutritionReading } from '../nutrition/types';

export type ScanSource = 'label' | 'barcode' | 'typed' | 'sample';
export const SOURCE_LABEL: Record<ScanSource, string> = {
  label: 'Label scan',
  barcode: 'Barcode',
  typed: 'Typed in',
  sample: 'Example',
};

/** What a label says, as read or typed. Everything on the results screen is worked out from this. */
export interface CurrentScan {
  source: ScanSource;
  title: string;
  text: string;
  /** `null` when there is no nutrition table. */
  nutrition: NutritionReading | null;
  pack: PackDetails;
  /** Numbers from a photo that still need comparing with the pack. For the check page only: never saved. */
  doubts?: Doubts;
  /** Photos shown beside the reading. In memory only: never save these. */
  photos: string[];
  /** Names that look misread but that the person said to keep as printed. */
  kept?: string[];
  /** What the person says is printed on the front. Missing until they have seen the question. */
  claims?: ClaimId[];
  /** Dietary fibre per 100 g or ml. Asked only for the high fibre claim. */
  fibre?: number | null;
  /** Set once saved, or when opened from history. */
  savedId?: string;
}

interface AppState {
  index: AdditiveIndex | null;
  dataError: string | null;
  profile: Profile;
  setProfile: (next: Profile | ((p: Profile) => Profile)) => void;
  /** The person's own notes about ingredients we do not know. */
  additions: Addition[];
  setAdditions: (next: Addition[] | ((l: Addition[]) => Addition[])) => void;
  scan: CurrentScan | null;
  setScan: (s: CurrentScan | null) => void;
  /** The reading being checked, before it becomes the scan. */
  draft: CurrentScan | null;
  setDraft: (s: CurrentScan | null) => void;
}

export const blankScan = (source: ScanSource): CurrentScan => ({
  source,
  title: '',
  text: '',
  nutrition: null,
  pack: {},
  photos: [],
});

export const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
