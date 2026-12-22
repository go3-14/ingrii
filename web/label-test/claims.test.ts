import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLAIM_IDS, checkClaim, type ClaimInput } from '../src/claims/claims';
import { buildIndex } from '../src/data/index';
import type { IndiaDataset } from '../src/data/india';
import type { Dataset } from '../src/data/types';
import type { Answer } from './score';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const index = buildIndex(read('additives.json') as Dataset, read('additives-india.json') as IndiaDataset);
const dir = new URL('./answers/', import.meta.url);
const packs = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Answer)
  .filter((a) => a.ingredientsText);
const inputOf = (a: Answer): ClaimInput => ({
  text: a.ingredientsText ?? '',
  nutrition: a.nutrition ? { basis: a.nutrition.basis, values: a.nutrition.values } : null,
  pack: {},
});
const byCode = (code: string) => packs.find((p) => p.code === code)!;
const fact = (code: string, claim: (typeof CLAIM_IDS)[number], label: string) =>
  checkClaim(claim, inputOf(byCode(code)), index).facts.find((f) => f.label === label)?.value;

// These run the claim check on typed-out text of real packs, so a miss here is the check's fault, not the photo reader's.
describe('claim check on real packs', () => {
  it('has packs to run on', () => {
    expect(packs.length).toBeGreaterThan(20);
  });
  it.each(packs.map((p) => [p.code, p] as const))(
    '%s: every claim gives facts and never judges the maker',
    (_code, pack) => {
      for (const id of CLAIM_IDS) {
        const f = checkClaim(id, inputOf(pack), index);
        expect(f.facts.length, id).toBeGreaterThan(0);
        expect(JSON.stringify(f)).not.toMatch(/\b(false|misleading|fake|illegal|unsafe|dangerous)\b/i);
      }
    },
  );

  it('multigrain: shows the first ingredient and the grains inside the mix', () => {
    expect(fact('8901499009043', 'multigrain', 'First ingredient')).toBe('MULTIGRAIN FLOUR MIX');
    expect(fact('8901499009043', 'multigrain', 'Other grains named')).toMatch(/Sorghum.*Rice.*Corn/i);
  });
  it('no added sugar: lists the sugar ingredients and the printed added sugars', () => {
    expect(fact('7622202225512', 'no-added-sugar', 'Sugar ingredients named')).toBe('Sugar (2nd), Invert Sugar (5th)');
    expect(fact('8901499009043', 'no-added-sugar', 'Added sugars per 100 g')).toBe('27 g');
  });
  it('real fruit: finds the fruit and not the flavours', () => {
    expect(fact('8901764092206', 'real-fruit', 'Fruit named')).toBe('MANGO PULP (2nd, 19.5%)');
    expect(fact('8901030831690', 'real-fruit', 'Fruit named')).toBe('MIXED FRUIT PULP BLEND (2nd, 60%)');
    expect(fact('8906059636936', 'real-fruit', 'Fruit named')).toBe('None');
  });
  it('high protein: shows protein per 100 g from the table', () => {
    expect(fact('8901499009043', 'high-protein', 'Protein per 100 g')).toBe('9 g');
  });
});
