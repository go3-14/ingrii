import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Answer } from '../../label-test/score';
import { buildIndex } from './index';
import type { IndiaDataset } from './india';
import { searchAdditives } from './search';
import type { Dataset } from './types';

const data = JSON.parse(
  readFileSync(new URL('../../public/data/additives-india.json', import.meta.url), 'utf8'),
) as IndiaDataset;
const byIns = new Map(data.additives.map((a) => [a.ins, a]));
const dir = new URL('../../label-test/answers/', import.meta.url);
const packs = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Answer);

describe('additives-india.json', () => {
  it('has unique, normalised codes', () => {
    expect(byIns.size).toBe(data.additives.length);
    for (const a of data.additives) {
      expect(a.ins).toMatch(/^\d{3,4}[a-z]?$/);
      expect(a.code).toBe(`E${a.ins}`);
      for (const v of a.variants) expect(v.ins.startsWith(`${a.ins}(`), v.ins).toBe(true);
    }
  });
  it('gives a link and a date for every source', () => {
    for (const s of Object.values(data.sources)) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.checked).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
  it('is complete: names, known jobs and known food groups', () => {
    for (const a of data.additives) {
      expect(a.name.trim(), a.ins).not.toBe('');
      for (const j of a.jobs) expect(data.jobs[j], `${a.ins} ${j}`).toBeTruthy();
      for (const g of a.fssai.foodGroups) expect(data.foodGroups[g], `${a.ins} ${g}`).toBeTruthy();
      expect(a.fssai.generalUse || a.fssai.foodGroups.length > 0, a.ins).toBe(true);
      for (const w of a.labelWarnings) expect(w.ref).not.toBe('');
    }
  });
  it('has an entry for every code on the test packs, with the right count', () => {
    const count = new Map<string, number>();
    for (const c of packs.flatMap((p) => p.additiveCodes ?? [])) count.set(c, (count.get(c) ?? 0) + 1);
    for (const [code, n] of count) expect(byIns.get(code.slice(1))?.seenOnPacks?.count, code).toBe(n);
    expect(data.additives.filter((a) => a.seenOnPacks).length).toBe(count.size);
  });
  // Read by eye in Appendix A, version 3. Guards the PDF parsing.
  it.each([
    ['102', false, ['1'], 'Tartrazine in flavoured dairy drinks, table 1'],
    ['211', false, ['1', '2', '9', '15'], 'through the BENZOATES group'],
    ['141', false, ['2', '15'], 'through a group name that wraps over several rows'],
    ['234', false, ['1', '6', '14'], 'Nisin, also in coconut water'],
    ['330', true, [], 'Citric acid, on the list for all foods'],
    ['551', true, ['2'], 'Silicon dioxide'],
  ])('%s is listed where FSSAI lists it', (ins, general, groups) => {
    const a = byIns.get(ins);
    expect(a?.fssai.generalUse).toBe(general);
    expect(a?.fssai.foodGroups).toEqual(expect.arrayContaining(groups));
  });
  it('carries the sweetener and MSG warnings', () => {
    for (const ins of ['950', '951', '954', '955', '960', '961', '962', '621'])
      expect(byIns.get(ins)?.labelWarnings.length, ins).toBeGreaterThan(0);
  });
  it('says what every additive on the test packs is, with a source', () => {
    for (const a of data.additives) {
      if (a.seenOnPacks) expect(a.about, a.ins).not.toBeNull();
      if (!a.about) continue;
      expect(a.about.text.trim(), a.ins).not.toBe('');
      expect(data.sources[a.about.source], a.ins).toBeTruthy();
      expect(a.about.ref, a.ins).not.toBe('');
      if (a.about.madeFrom !== null) expect(data.madeFrom[a.about.madeFrom], a.ins).toBeTruthy();
    }
  });
  it('says when an additive can come from animals, and what settles it', () => {
    expect(byIns.get('322')?.about?.madeFrom).toBe('plant-or-animal');
    expect(byIns.get('471')?.about?.madeFrom).toBe('fats-or-oils');
    expect(byIns.get('631')?.about?.madeFrom).toBeNull();
    expect(data.vegMark.text).toContain('brown');
  });
  it('makes no health or halal claims', () => {
    const own = JSON.stringify([
      data.jobs,
      data.foodGroups,
      data.additives.map((a) => [a.name, a.jobs, a.about?.text]),
    ]);
    expect(own).not.toMatch(/\b(?:safe|unsafe|toxic|dangerous|harmful|halal|banned)\b/i);
  });
});

describe('on top of the older data', () => {
  const old = JSON.parse(readFileSync(new URL('../../public/data/additives.json', import.meta.url), 'utf8')) as Dataset;
  const plain = buildIndex(old);
  const index = buildIndex(old, data);
  it('covers every India additive and shows its sourced name', () => {
    for (const a of data.additives) expect(index.byCode.get(a.code), a.code).toMatchObject({ name: a.name, india: a });
  });
  it('keeps the older names, except where FSSAI gives the name to another code', () => {
    const moved = [...plain.byAlias].filter(([alias, a]) => index.byAlias.get(alias)?.code !== a.code);
    expect(moved.map(([alias, a]) => [alias, a.code, index.byAlias.get(alias)?.code])).toEqual([
      ['thiodipropionicacid', 'E313', 'E388'],
      ['amidatedpectin', 'E440b', 'E440'],
      ['dicalciumdiphosphate', 'E540', 'E450'],
      ['polydimethylsiloxane', 'E900a', 'E900'],
    ]);
  });
  it('still finds an additive by its older name', () => {
    for (const a of plain.byCode.values())
      expect(
        searchAdditives(index, a.name, 600).map((h) => h.code),
        a.name,
      ).toContain(a.code);
  });
});
