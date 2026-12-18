import { useCallback, useState } from 'react';

/** State saved to localStorage. `parse` must turn whatever was stored into a valid value. */
export function useLocalStorage<T>(key: string, parse: (raw: unknown) => T): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return parse(saved === null ? null : JSON.parse(saved));
    } catch {
      return parse(null);
    }
  });
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        try {
          localStorage.setItem(key, JSON.stringify(v));
        } catch {
          /* storage full or blocked: keep working in memory */
        }
        return v;
      });
    },
    [key],
  );
  return [value, set];
}
