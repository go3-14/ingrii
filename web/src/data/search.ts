import type { AdditiveIndex } from './index';
import type { Additive } from './types';

// "e102", "E 102", "INS-102", "102", "150a", "e15" (a prefix typed so far)
const CODE_QUERY = /^(?:e|ins)?[\s.-]*(\d{2,4})([a-z])?$/i;

const byCodeOrder = (a: Additive, b: Additive) => a.code.localeCompare(b.code, undefined, { numeric: true });
const firstPerCode = (list: Additive[]) => [...new Map([...list].reverse().map((a) => [a.code, a])).values()].reverse();

/** Finds additives by code ("E10", "ins 102") or by part of the name. First record wins for duplicated codes. */
export function searchAdditives(index: AdditiveIndex, query: string, limit = 30): Additive[] {
  const q = query.trim();
  if (!q) return [];
  const codeMatch = CODE_QUERY.exec(q);
  if (codeMatch) {
    const prefix = `E${codeMatch[1]}${(codeMatch[2] ?? '').toLowerCase()}`;
    const exact = index.byCode.get(prefix);
    const starts = firstPerCode(index.all.filter((a) => a.code.startsWith(prefix) && a.code !== prefix)).sort(
      byCodeOrder,
    );
    return [...(exact ? [exact] : []), ...starts].slice(0, limit);
  }
  const needle = q.toLowerCase();
  const names = (a: Additive) =>
    [
      a.name,
      a.alsoCalled ?? '',
      ...(a.india?.variants.map((v) => v.name) ?? []),
      ...(index.otherNames.get(a.code) ?? []),
    ].map((n) => n.toLowerCase());
  const hits = index.all.filter((a) => names(a).some((n) => n.includes(needle)));
  const starts = (a: Additive) => (names(a).some((n) => n.startsWith(needle)) ? 0 : 1);
  return firstPerCode(hits.sort((a, b) => starts(a) - starts(b) || byCodeOrder(a, b))).slice(0, limit);
}
