import { CLAIM_IDS } from '../claims/claims';
import { parseProfile, type Profile } from '../analysis/profile';
import { NUTRIENTS, type NutritionReading, type NutritionValues } from '../nutrition/types';
import type { PackDetails } from '../nutrition/facts';
import { parseAdditions, type Addition } from './additions';
import { SOURCE_LABEL, type ScanSource } from './context';
import type { SavedScan } from './history';

/** Everything a person has saved, in one file they keep themselves. */
export interface Backup {
  app: 'ingrii';
  version: 1;
  profile: Profile;
  additions: Addition[];
  scans: SavedScan[];
}

export const MAX_FILE = 5_000_000;
const MAX_TEXT = 20_000;

export const makeBackup = (profile: Profile, additions: Addition[], scans: SavedScan[]): Backup => ({
  app: 'ingrii',
  version: 1,
  profile,
  additions,
  scans,
});

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const amount = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

function parseNutritionReading(raw: unknown): NutritionReading | null {
  if (!isObj(raw) || !isObj(raw.values)) return null;
  const from = raw.values;
  const basis = (['100g', '100ml', 'serving'] as const).find((b) => b === raw.basis) ?? null;
  return { basis, values: Object.fromEntries(NUTRIENTS.map((n) => [n, amount(from[n])])) as NutritionValues };
}

function parsePack(raw: unknown): PackDetails {
  if (!isObj(raw)) return {};
  const kind = (['food', 'drink'] as const).find((k) => k === raw.kind);
  return {
    ...(amount(raw.packSize) ? { packSize: amount(raw.packSize)! } : {}),
    ...(amount(raw.servingSize) ? { servingSize: amount(raw.servingSize)! } : {}),
    ...(kind ? { kind } : {}),
  };
}

function parseScan(raw: unknown): SavedScan | null {
  if (!isObj(raw)) return null;
  const { id, createdAt, source, title, text } = raw;
  if (typeof id !== 'string' || !id || id.length > 100) return null;
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return null;
  if (typeof source !== 'string' || !Object.hasOwn(SOURCE_LABEL, source)) return null;
  if (typeof title !== 'string' || typeof text !== 'string' || text.length > MAX_TEXT) return null;
  return {
    id,
    createdAt,
    source: source as ScanSource,
    title: title.slice(0, 200),
    text,
    nutrition: parseNutritionReading(raw.nutrition),
    pack: parsePack(raw.pack),
    kept: Array.isArray(raw.kept) ? raw.kept.filter((k): k is string => typeof k === 'string').slice(0, 100) : [],
    ...(Array.isArray(raw.claims) ? { claims: CLAIM_IDS.filter((c) => (raw.claims as unknown[]).includes(c)) } : {}),
    ...(amount(raw.fibre) === null ? {} : { fibre: amount(raw.fibre) }),
  };
}

/** Reads a backup file. Anything could be in it, so every part is rebuilt. `null` when it is not one of ours. */
export function parseBackup(json: string): Backup | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObj(raw) || raw.app !== 'ingrii' || raw.version !== 1) return null;
  const scans = Array.isArray(raw.scans) ? raw.scans.map(parseScan).filter((s): s is SavedScan => s !== null) : [];
  return makeBackup(parseProfile(raw.profile), parseAdditions(raw.additions), scans.slice(0, 100));
}
