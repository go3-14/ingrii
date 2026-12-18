import { createContext, useContext } from 'react';
import type { Profile } from '../analysis/profile';
import type { AdditiveIndex } from '../data/index';

/** The scan currently shown on the results screen. */
export interface CurrentScan {
  source: 'label' | 'barcode';
  title: string;
  text: string;
  /** Set once saved, or when opened from history. */
  savedId?: string;
}

interface AppState {
  index: AdditiveIndex | null;
  dataError: string | null;
  profile: Profile;
  setProfile: (next: Profile | ((p: Profile) => Profile)) => void;
  scan: CurrentScan | null;
  setScan: (s: CurrentScan | null) => void;
}

export const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
