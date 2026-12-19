import type { Additive, Dataset } from './types';

export interface AdditiveIndex {
  version: string;
  source: string;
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

export function buildIndex(dataset: Dataset): AdditiveIndex {
  const byCode = new Map<string, Additive>();
  const byAlias = new Map<string, Additive>();
  for (const a of dataset.additives) {
    if (!byCode.has(a.code)) byCode.set(a.code, a);
    for (const alias of aliasesOf(a.name)) if (!byAlias.has(alias)) byAlias.set(alias, a);
  }
  const alternatives = [...byAlias.keys()]
    .sort((x, y) => y.length - x.length)
    .map((alias) => escapeRegex(alias).replace(/ /g, '\\s+'));
  const aliasPattern = alternatives.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu')
    : null;
  return { version: dataset.version, source: dataset.source, all: dataset.additives, byCode, byAlias, aliasPattern };
}

export async function loadDataset(url = `${import.meta.env.BASE_URL}data/additives.json`): Promise<Dataset> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load additive data (${res.status})`);
  return (await res.json()) as Dataset;
}
