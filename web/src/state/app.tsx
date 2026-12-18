import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseProfile } from '../analysis/profile';
import { buildIndex, loadDataset, type AdditiveIndex } from '../data/index';
import { Ctx, type CurrentScan } from './context';
import { useLocalStorage } from './useLocalStorage';

export function AppProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<AdditiveIndex | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [profile, setProfile] = useLocalStorage('ingrii.profile.v1', parseProfile);
  const [scan, setScanState] = useState<CurrentScan | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDataset()
      .then((d) => !cancelled && setIndex(buildIndex(d)))
      .catch(
        (e: unknown) => !cancelled && setDataError(e instanceof Error ? e.message : 'Could not load additive data'),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  const setScan = useCallback((s: CurrentScan | null) => setScanState(s), []);
  const value = useMemo(
    () => ({ index, dataError, profile, setProfile, scan, setScan }),
    [index, dataError, profile, setProfile, scan, setScan],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
