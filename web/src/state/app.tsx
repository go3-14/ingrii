import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseProfile } from '../analysis/profile';
import { loadIndex, type AdditiveIndex } from '../data/index';
import { Ctx, type CurrentScan } from './context';
import { useLocalStorage } from './useLocalStorage';

export function AppProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<AdditiveIndex | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [profile, setProfile] = useLocalStorage('ingrii.profile.v1', parseProfile);
  const [scan, setScan] = useState<CurrentScan | null>(null);
  const [draft, setDraft] = useState<CurrentScan | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadIndex()
      .then((i) => !cancelled && setIndex(i))
      .catch(
        (e: unknown) => !cancelled && setDataError(e instanceof Error ? e.message : 'Could not load additive data'),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({ index, dataError, profile, setProfile, scan, setScan, draft, setDraft }),
    [index, dataError, profile, setProfile, scan, draft],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
