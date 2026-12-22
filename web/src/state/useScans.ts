import { useCallback, useEffect, useState } from 'react';
import { listScans, type SavedScan } from './history';

/** Saved scans, newest first. `null` while they load. `failed` when this browser blocks storage. */
export function useScans() {
  const [scans, setScans] = useState<SavedScan[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(
    () =>
      listScans()
        .then(setScans)
        .catch(() => {
          setScans([]);
          setFailed(true);
        }),
    [],
  );
  useEffect(() => void reload(), [reload]);
  return { scans, failed, reload };
}
