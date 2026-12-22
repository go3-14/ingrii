import { aliasKey } from '../data/index';

/** Something a person wrote about an ingredient we do not know. Kept on their device and never mixed into our data. */
export interface Addition {
  name: string;
  note: string;
  /** YYYY-MM-DD. */
  date: string;
}

export const MAX_NAME = 80;
export const MAX_NOTE = 500;
const MAX_ADDITIONS = 200;

const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);
export const additionKey = (name: string) => aliasKey(name.replace(/\s+/g, ' ').trim());

/** Stored data is external input: keep only entries that are whole. */
export function parseAdditions(raw: unknown): Addition[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Map<string, Addition>();
  for (const r of raw as unknown[]) {
    if (typeof r !== 'object' || r === null) continue;
    const { name, note, date } = r as Record<string, unknown>;
    if (typeof name !== 'string' || typeof note !== 'string' || typeof date !== 'string') continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !additionKey(clean(name, MAX_NAME))) continue;
    seen.set(additionKey(clean(name, MAX_NAME)), { name: clean(name, MAX_NAME), note: clean(note, MAX_NOTE), date });
  }
  return [...seen.values()].slice(-MAX_ADDITIONS);
}

/** Adds an entry, replacing an older one for the same name. */
export const withAddition = (list: Addition[], next: Addition): Addition[] =>
  parseAdditions([...list.filter((a) => additionKey(a.name) !== additionKey(next.name)), next]);

export const withoutAddition = (list: Addition[], name: string): Addition[] =>
  list.filter((a) => additionKey(a.name) !== additionKey(name));
