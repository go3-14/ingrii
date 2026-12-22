import type { IndiaAdditive, IndiaDataset } from './india';
import { OTHER_NAMES } from './names';
import type { Additive, Dataset } from './types';

export interface AdditiveIndex {
  version: string;
  source: string;
  /** The sourced India-first data, for its sources and plain-word lists. */
  india: IndiaDataset | null;
  all: Additive[];
  /** First record wins when a code is duplicated in the dataset. */
  byCode: Map<string, Additive>;
  /** Alias (as `aliasKey` writes it) -> additive. Used for matching by name. */
  byAlias: Map<string, Additive>;
  /** Short aliases such as "MSG", which count only in capitals. */
  acronyms: Set<string>;
  /** Every other name we hold for a code, for search. */
  otherNames: Map<string, string[]>;
  /** Every name as written in our data -> additive, for "did you mean". */
  written: Map<string, Additive>;
  /** One case-insensitive, whole-word regex over every alias, longest first. `null` if there are none. */
  aliasPattern: RegExp | null;
}

/** Finds the additive for a name as written on a label, allowing a plural ("lecithins" -> "lecithin"). */
export function aliasLookup(index: AdditiveIndex, written: string): Additive | undefined {
  const key = aliasKey(written);
  if (index.acronyms.has(key) && written !== written.toUpperCase()) return undefined;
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
  // Ordinary starch, not the treated kinds that have a code.
  'starches',
  // "Saturated fatty acids" is a row in many nutrition tables.
  'fatty acid',
  'fatty acids',
]);

/**
 * One key for the ways a label may write a name: spaces, hyphens and apostrophes are left out, and the
 * British and American spellings are the same ("Beta carotene", "sodium metabisulphite").
 */
export const aliasKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[\s\-\u2010-\u2013'\u2019\u2032]/g, '')
    .replace(/sulph/g, 'sulf')
    .replace(/aluminum/g, 'aluminium')
    .replace(/i[sz]ed/g, 'ized');

/** The part of the alias pattern for one name. It must accept every spelling that shares its `aliasKey`. */
const aliasRegex = (alias: string) =>
  escapeRegex(alias)
    .replace(/sul(?:f|ph)/g, 'sul(?:f|ph)')
    .replace(/alumini?um/g, 'alumini?um')
    .replace(/i[sz]ed/g, 'i[sz]ed')
    .replace(/['\u2019\u2032]/g, "['\\u2019\\u2032]?")
    .replace(/ ?[-\u2010-\u2013] ?/g, '[\\s\\-\\u2010-\\u2013]*')
    .replace(/ /g, '[\\s\\-\\u2010-\\u2013]+');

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

// FSSAI names that are too wide once the qualifier is cut: "Starches, enzyme treated", "Cyclodextrin, alpha-".
// Caramels are left to their codes: "Caramel" alone does not say which of the four it is.
const NOT_FROM_FSSAI = /^(?:caramel|cyclodextrin|dextrins|polyvinylpyrrolidone|salts of|starches|tocopherol)\b/i;

/** The names FSSAI's list gives an additive: "Malic acid, DL-" -> "malic acid", "Pectins" -> "pectin". */
export function fssaiAliases(a: Pick<IndiaAdditive, 'name' | 'variants'>): string[] {
  const names = [a.name, ...a.variants.map((v) => v.name)].flatMap((name) => {
    // These words tell two additives apart: "Polyoxyethylene (8) stearate", "... cellulose, enzymatically hydrolysed".
    if (NOT_FROM_FSSAI.test(name) || /\(\d|, enzym/.test(name)) return [];
    const main = normaliseAlias(
      name
        .replace(/\([^)]*\)/g, ' ')
        .replace(/,.*$/, '')
        .replace(/ from .*$/, ''),
    );
    return main.length >= MIN_ALIAS_LENGTH && !NAME_STOPLIST.has(main) ? [main.replace(/(?<=[a-z]{4}[^s])s$/, '')] : [];
  });
  return [...new Set(names)];
}

/** Puts the sourced India data on top of the older records. People see the sourced name. */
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
  for (const a of all) if (!byCode.has(a.code)) byCode.set(a.code, a);

  const acronyms = new Set<string>();
  const otherNames = new Map<string, string[]>();
  const written = new Map<string, Additive>();
  const addAlias = (alias: string, a: Additive) => {
    const key = aliasKey(alias);
    if (!byAlias.has(key)) byAlias.set(key, a);
    if (byAlias.get(key) === a) written.set(alias, a);
  };
  // Sourced names go first, so they win over an older record that uses the same name for another code.
  for (const a of india ? byCode.values() : []) if (a.india) for (const n of fssaiAliases(a.india)) addAlias(n, a);
  for (const { code, names } of india ? OTHER_NAMES : []) {
    const a = byCode.get(code);
    if (!a) continue;
    otherNames.set(code, [...(otherNames.get(code) ?? []), ...names]);
    for (const name of names) {
      if (/^[A-Z]{3,5}$/.test(name)) acronyms.add(aliasKey(name));
      addAlias(normaliseAlias(name), a);
    }
  }
  for (const a of all) {
    // Records that exist only in the India data have no older name.
    if (a.india && !a.alsoCalled) continue;
    for (const alias of aliasesOf(a.alsoCalled ?? a.name)) addAlias(alias, a);
  }
  const alternatives = [...written.keys()].sort((x, y) => y.length - x.length).map(aliasRegex);
  const aliasPattern = alternatives.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu')
    : null;
  return {
    version: dataset.version,
    source: dataset.source,
    india,
    all,
    byCode,
    byAlias,
    acronyms,
    otherNames,
    written,
    aliasPattern,
  };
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
