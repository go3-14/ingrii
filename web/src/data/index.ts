import type { IndiaDataset } from './india';
import type { Additive, Dataset } from './types';

export interface AdditiveIndex {
  version: string;
  source: string;
  /** The sourced India-first data, for its sources and plain-word lists. */
  india: IndiaDataset | null;
  all: Additive[];
  /** First record wins when a code is duplicated in the dataset. */
  byCode: Map<string, Additive>;
  /** Alias (lower-case, single spaces) -> additive. Used for matching by name. */
  byAlias: Map<string, Additive>;
  /** One case-insensitive, whole-word regex over every alias, longest first. `null` if there are none. */
  aliasPattern: RegExp | null;
}

/** Finds the additive for a name as written on a label, allowing a plural ("lecithins" -> "lecithin"). */
export function aliasLookup(index: AdditiveIndex, written: string): Additive | undefined {
  const key = written.toLowerCase().replace(/\s+/g, ' ').trim();
  return (
    index.byAlias.get(key) ?? index.byAlias.get(key.replace(/es$/, '')) ?? index.byAlias.get(key.replace(/s$/, ''))
  );
}

/** What it does, in a few words, as printed on Indian packs. Empty when we have not seen it on one. */
export const jobsOf = (a: Additive): string => a.india?.jobs.join(', ') ?? '';

/** Aliases shorter than this are too likely to be ordinary words. */
const MIN_ALIAS_LENGTH = 5;

/**
 * Names that are real additives but would mostly be false hits on a label
 * (packaging, gases, generic words left over after splitting "Alpha, Beta, Gamma Carotene").
 */
const NAME_STOPLIST = new Set([
  'gold',
  'silver',
  'oxygen',
  'helium',
  'argon',
  'butane',
  'propane',
  'nitrogen',
  'hydrogen',
  'alpha',
  'beta',
  'gamma',
  'salts',
  'water',
  'sodium salt',
  // Left over from brackets in record names: these are words for a job or a grade, not an additive.
  'thickener',
  'stabiliser',
  'gelling agent',
  'class ii',
  'class iii',
  // On a label this is nearly always the spice. The colour is found by its code or as "curcumin".
  'turmeric',
  // "Saturated fatty acids" is a row in many nutrition tables.
  'fatty acid',
  'fatty acids',
]);

const normaliseAlias = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Riboflavin (Vitamin B2)" -> ["Riboflavin", "Vitamin B2"]; "A / B, C" -> ["A", "B", "C"]. */
export function aliasesOf(name: string): string[] {
  const inBrackets = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const outside = name.replace(/\([^)]*\)/g, ' ');
  return [outside, ...inBrackets]
    .flatMap((part) => part.split(/[/,]/))
    .map(normaliseAlias)
    .filter((a) => a.length >= MIN_ALIAS_LENGTH && !NAME_STOPLIST.has(a) && /[a-z]/.test(a));
}

/**
 * Puts the sourced India data on top of the older records. The older names still drive matching by name,
 * because the matcher was tested with them; people see the sourced name.
 */
function withIndia(all: Additive[], india: IndiaDataset): Additive[] {
  const sourced = new Map(india.additives.map((a) => [a.code, a]));
  const merged = all.map((a) => {
    const i = sourced.get(a.code);
    return i ? { ...a, name: i.name, alsoCalled: a.name, india: i } : a;
  });
  const known = new Set(all.map((a) => a.code));
  const added = india.additives
    .filter((i) => !known.has(i.code))
    .map((i): Additive => ({
      id: `india-${i.code}`,
      code: i.code,
      name: i.name,
      info: null,
      type: null,
      halal: null,
      risk: null,
      bannedIn: null,
      issues: [],
      india: i,
    }));
  return [...merged, ...added];
}

export function buildIndex(dataset: Dataset, india: IndiaDataset | null = null): AdditiveIndex {
  const all = india ? withIndia(dataset.additives, india) : dataset.additives;
  const byCode = new Map<string, Additive>();
  const byAlias = new Map<string, Additive>();
  for (const a of all) {
    if (!byCode.has(a.code)) byCode.set(a.code, a);
    // Records added from the India data match by code only: "Tocopherol concentrate, mixed" would claim "mixed".
    if (a.india && !a.alsoCalled) continue;
    for (const alias of aliasesOf(a.alsoCalled ?? a.name)) if (!byAlias.has(alias)) byAlias.set(alias, a);
  }
  const alternatives = [...byAlias.keys()]
    .sort((x, y) => y.length - x.length)
    .map((alias) => escapeRegex(alias).replace(/ /g, '\\s+'));
  const aliasPattern = alternatives.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu')
    : null;
  return { version: dataset.version, source: dataset.source, india, all, byCode, byAlias, aliasPattern };
}

async function loadJson<T>(file: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!res.ok) throw new Error(`Could not load additive data (${res.status})`);
  return (await res.json()) as T;
}

export async function loadIndex(): Promise<AdditiveIndex> {
  const [dataset, india] = await Promise.all([
    loadJson<Dataset>('additives.json'),
    loadJson<IndiaDataset>('additives-india.json'),
  ]);
  return buildIndex(dataset, india);
}
