import { describe, expect, it } from 'vitest';
import type { SavedScan } from './history';
import { makeBackup, parseBackup } from './backup';

const scan: SavedScan = {
  id: 'a',
  createdAt: 5,
  source: 'typed',
  title: 'Noodles',
  text: 'Maida, salt',
  nutrition: null,
  pack: { packSize: 70 },
  kept: ['lecthin'],
  claims: ['whole-wheat', 'high-fibre'],
  fibre: 4,
};
const full = makeBackup(
  { avoid: ['E621'], allergens: ['milk'] },
  [{ name: 'Karawan', note: 'A tree', date: '2026-12-22' }],
  [scan],
);

describe('parseBackup', () => {
  it('gives back what was exported', () => {
    expect(parseBackup(JSON.stringify(full))).toEqual(full);
  });
  it('refuses other files', () => {
    for (const s of ['', 'nope', '[]', '{}', '{"app":"other","version":1}', '{"app":"ingrii","version":2}']) {
      expect(parseBackup(s), s).toBeNull();
    }
  });
  it('drops broken scans and values, and never turns a missing value into zero', () => {
    const odd = {
      ...scan,
      nutrition: { basis: 'cup', values: { sugars: -4, fat: 'x', sodium: 9 } },
      pack: { packSize: 'big' },
      claims: ['whole-wheat', '__proto__', 7],
      fibre: -1,
    };
    const b = parseBackup(JSON.stringify({ ...full, scans: [{}, null, { ...scan, source: '__proto__' }, odd] }));
    expect(b?.scans).toHaveLength(1);
    expect(b?.scans[0].nutrition).toMatchObject({ basis: null, values: { sugars: null, fat: null, sodium: 9 } });
    expect(b?.scans[0].pack).toEqual({});
    expect(b?.scans[0].claims).toEqual(['whole-wheat']);
    expect(b?.scans[0].fibre).toBeUndefined();
  });
});
