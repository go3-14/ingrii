import { describe, expect, it } from 'vitest';
import { MAX_NAME, MAX_NOTE, parseAdditions, withAddition, withoutAddition } from './additions';

const a = { name: 'Karawan extract', note: 'From a tree', date: '2026-12-22' };

describe('additions', () => {
  it('drops junk', () => {
    expect(parseAdditions(null)).toEqual([]);
    expect(parseAdditions([5, {}, { ...a, date: 'soon' }, { ...a, name: ' ' }, a])).toEqual([a]);
  });
  it('limits lengths', () => {
    const [x] = parseAdditions([{ ...a, name: 'n'.repeat(999), note: 'x'.repeat(9999) }]);
    expect([x.name.length, x.note.length]).toEqual([MAX_NAME, MAX_NOTE]);
  });
  it('replaces and removes by name, whatever the capitals', () => {
    const list = withAddition([a], { ...a, name: 'KARAWAN EXTRACT', note: 'New' });
    expect(list.map((x) => x.note)).toEqual(['New']);
    expect(withoutAddition(list, 'karawan extract')).toEqual([]);
  });
});
