import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Dataset } from '../data/types';
import { buildIndex } from '../data/index';
import { findAdditives } from './matcher';

const dataset = JSON.parse(
  readFileSync(new URL('../../public/data/additives.json', import.meta.url), 'utf8'),
) as Dataset;
const index = buildIndex(dataset);

/** Codes found in `text`, in order of first appearance. */
function codes(text: string): string[] {
  return [...new Set(findAdditives(text, index).matches.map((m) => m.additive.code))];
}

describe('code formats', () => {
  it('matches a plain E-number', () => {
    expect(codes('colour E102')).toEqual(['E102']);
  });
  it.each(['E 330', 'E-330', 'E.330', 'e330', 'INS 330', 'INS330', 'ins-330'])('matches "%s"', (t) => {
    expect(codes(`acidity regulator ${t}`)).toEqual(['E330']);
  });
  it('matches sub-codes', () => {
    expect(codes('colour E150a and E150d')).toEqual(['E150a', 'E150d']);
    expect(codes('E160a')).toEqual(['E160a']);
  });
  it('ignores a roman-numeral variant suffix like E160a(ii)', () => {
    expect(codes('colour E160a(ii)')).toEqual(['E160a']);
  });
  it('does not turn E150a into E150 or the reverse', () => {
    expect(codes('E150')).toEqual(['E150']);
    expect(codes('E150a')).toEqual(['E150a']);
  });
});

describe('prefix collisions', () => {
  it('E1000 does not also match E100', () => {
    expect(codes('E1000')).toEqual(['E1000']);
  });
  it('E100 does not match E1000', () => {
    expect(codes('E100')).toEqual(['E100']);
  });
  it('both are found when both are present', () => {
    expect(codes('E100, E1000')).toEqual(['E100', 'E1000']);
  });
  it('does not match digits glued to a longer number', () => {
    expect(codes('E12345')).toEqual([]);
  });
});

describe('lists', () => {
  it('reads "E322, 471" and "E322 and E471"', () => {
    expect(codes('emulsifier E322, 471')).toEqual(['E322', 'E471']);
    expect(codes('emulsifier E322 and E471')).toEqual(['E322', 'E471']);
  });
  it('reads a parenthesised bare list after a class name', () => {
    expect(codes('Emulsifier (322, 471)')).toEqual(['E322', 'E471']);
    expect(codes('acidity regulator (330)')).toEqual(['E330']);
  });
  it('does not read quantities as additives', () => {
    expect(codes('Net weight (100 g)')).toEqual([]);
    expect(codes('Serves 330 ml, energy 500 kcal')).toEqual([]);
    expect(codes('E330, 100 g sugar')).toEqual(['E330']);
  });
  it('does not read bare numbers outside brackets', () => {
    expect(codes('best before 330 days, batch 471')).toEqual([]);
  });
});

describe('Indian label styles', () => {
  it.each([
    ['Leavening Agents (500(ii), 503(ii))', ['E500', 'E503']],
    ['RAISING AGENTS [503(ii) & 500(ii)]', ['E503', 'E500']],
    ['Emulsifier of vegetable origin [472e]', ['E472e']],
    ['EMULSIFIERS [472e & 322(i)]', ['E472e', 'E322']],
    ['Raising agents (INS ??? & 500(ii))', ['E500']],
    ['colour (150 d)', ['E150d']],
    ['Colours [INS 160 a (ii) & (iii)]', ['E160a']],
    ['synthetic food colours (102,110)', ['E102', 'E110']],
    ['Emulsifiers: 322, 471', ['E322', 'E471']],
    ['Acidity regulator - 330', ['E330']],
    ['Flavour enhancer 621, salt', ['E621']],
    ['Leavening Agents (500(ii), 503i)', ['E500', 'E503']],
  ])('reads "%s"', (text, want) => {
    expect(codes(text)).toEqual(want);
  });
  it.each([
    'Colour 100 g',
    'Sweetener 1000 mg',
    'Colour (beetroot, 100 g)',
    'Preservative 211.5',
    'flavour 471',
    'Salt 330, sugar 471',
    'Thickener, stabiliser, gelling agent',
    'class II preservatives',
    'Saturated fatty acids 296',
    'Turmeric powder',
    'Permitted lactic acid cultures',
  ])('finds nothing in "%s"', (text) => {
    expect(codes(text)).toEqual([]);
  });
  it('does not take the next word for a sub-code letter', () => {
    expect(codes('E150 a caramel colour')).toEqual(['E150']);
  });
  it('reports an unknown bare code after a class word', () => {
    expect(findAdditives('Antioxidant (307b)', index).unknownCodes).toEqual(['E307b']);
    expect(findAdditives('Emulsifier 999', index).unknownCodes.length + codes('Emulsifier 999').length).toBe(1);
  });
});

describe('OCR mistakes', () => {
  it('reads letter O as 0 and I/l as 1 inside a code', () => {
    expect(codes('colour E1O2')).toEqual(['E102']);
    expect(codes('colour EI02')).toEqual(['E102']);
    expect(codes('preservative E2OO')).toEqual(['E200']);
  });
  it('does not turn ordinary words into codes', () => {
    expect(codes('Ello Ellie Eoil Elll')).toEqual([]);
  });
});

describe('unknown codes', () => {
  it('reports a prefixed code that is not in the dataset', () => {
    const r = findAdditives('colour E9999', index);
    expect(r.matches).toEqual([]);
    expect(r.unknownCodes).toEqual(['E9999']);
  });
  it('does not report bare unknown numbers', () => {
    expect(findAdditives('Mfd (2020)', index).unknownCodes).toEqual([]);
  });
});

describe('names', () => {
  it('finds an additive by name', () => {
    expect(codes('Ingredients: sugar, Citric acid, water')).toContain('E330');
  });
  it('matches whole words only', () => {
    expect(codes('golden syrup, silvery finish')).toEqual([]);
  });
  it('skips generic one-word names', () => {
    expect(codes('packed with oxygen absorber, silver pack')).toEqual([]);
  });
  it('lists an additive once even when both its name and code appear', () => {
    const r = findAdditives('Citric acid (E330)', index);
    expect(r.additives.map((a) => a.code)).toEqual(['E330']);
    expect(r.matches.map((m) => m.via).sort()).toEqual(['code', 'name']);
  });
});

describe('plural names', () => {
  it('finds "lecithins" when the dataset says "Lecithin"', () => {
    expect(codes('emulsifiers: lecithins (SOYA), vanillin.')).toContain('E322');
  });
  it('still matches the singular', () => {
    expect(codes('emulsifier: lecithin')).toContain('E322');
  });
  it('does not match inside a longer word', () => {
    expect(codes('lecithinase')).toEqual([]);
  });
});

describe('positions', () => {
  it('reports where each match is so the UI can highlight it', () => {
    const text = 'colour (E102), acidity regulator E330';
    const r = findAdditives(text, index);
    for (const m of r.matches) expect(text.slice(m.start, m.end)).toBe(m.text);
    expect(r.matches.map((m) => m.text)).toEqual(['E102', 'E330']);
  });
});

describe('realistic label', () => {
  it('finds the additives on the design sample label', () => {
    const label =
      'Wheat flour, edible vegetable oil (palm), salt, sugar, flavour enhancer (E621), colour (E102, E150d), acidity regulator (330), emulsifier (INS 471), dehydrated vegetables.';
    expect(codes(label)).toEqual(['E621', 'E102', 'E150d', 'E330', 'E471']);
  });
  it('returns nothing for text with no additives', () => {
    expect(codes('Fresh whole milk. Keep refrigerated. Best before 12/2026.')).toEqual([]);
  });
});
