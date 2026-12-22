import { useMemo } from 'react';
import { explain } from '../explain/explain';
import { useApp, type CurrentScan } from './context';

/** Every ingredient of a scan with what we know about it. Worked out each time, never stored. */
export function useExplained(scan: CurrentScan | null) {
  const { index, profile, additions } = useApp();
  return useMemo(
    () => (scan && index ? explain(scan.text, index, profile, additions) : null),
    [scan, index, profile, additions],
  );
}
