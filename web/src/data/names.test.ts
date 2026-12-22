import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findAdditives } from '../matcher/matcher';
import { aliasKey, buildIndex, fssaiAliases } from './index';
import type { IndiaDataset } from './india';
import { NAME_SOURCES, OTHER_NAMES } from './names';
import { searchAdditives } from './search';
import type { Dataset } from './types';
import { findWords } from './words';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8'));
const india = read('additives-india.json') as IndiaDataset;
const index = buildIndex(read('additives.json') as Dataset, india);
const codes = (text: string) => findAdditives(text, index).additives.map((a) => a.code);
const words = (text: string) => findWords(text).map((m) => m.word.id);

describe('names on labels', () => {
  it.each([
    ['Baking Soda', 'E500'],
    ['Sodium Bicarbonate', 'E500'],
    ['sodium hydrogen carbonate', 'E500'],
    ['Ammonium bicarbonate', 'E503'],
    ['Potassium bicarbonate', 'E501'],
    ['Glycerine', 'E422'],
    ['Glycerol', 'E422'],
    ['MSG', 'E621'],
    ['Monosodium Glutamate', 'E621'],
    ['Ajinomoto', 'E621'],
    ['Aji-no-moto', 'E621'],
    ['Sodium metabisulphite', 'E223'],
    ['Sodium metabisulfite', 'E223'],
    ['TBHQ', 'E319'],
    ['BHA', 'E320'],
    ['BHT', 'E321'],
    ['Allura red', 'E129'],
    ['Brilliant blue', 'E133'],
    ['Carmine', 'E120'],
    ['Paprika extract', 'E160c'],
    ['Beta carotene', 'E160a'],
    ['Mono and diglycerides', 'E471'],
    ['Mono- and di-glycerides of fatty acids', 'E471'],
    ['DATEM', 'E472e'],
    ['PGPR', 'E476'],
    ['Polyglycerol polyricinoleate', 'E476'],
    ['Pectin', 'E440'],
    ['Sorbitol', 'E420'],
    ['Polydextrose', 'E1200'],
    ['Phosphoric acid', 'E338'],
    ['Sodium citrate', 'E331'],
    ['Tricalcium phosphate', 'E341'],
    ['Sodium tripolyphosphate', 'E451'],
    ['Disodium inosinate', 'E631'],
    ['Disodium guanylate', 'E627'],
    ['Natamycin', 'E235'],
    ['Papain', 'E1101'],
    ['Amylase', 'E1100'],
    ['Sodium carboxymethyl cellulose', 'E466'],
    ['Sodium Aluminum Phosphate', 'E541'],
  ])('finds "%s"', (name, code) => {
    expect(codes(`Sugar, ${name}, Salt`)).toEqual([code]);
  });
  it.each([
    ['Vanillin', 'vanillin'],
    ['Ethyl Vanillin', 'vanillin'],
    ['Whole Wheat Flour', 'whole-wheat-flour'],
    ['Whole Wheat Flour (Atta)', 'atta'],
    ['Whey Powder', 'whey'],
    ['Modified Starch', 'modified-starch'],
    ['Sodium Caseinate', 'caseinate'],
    ['Soy Protein Isolate', 'soy-protein'],
    ['Niacin', 'niacin'],
    ['Ferrous Fumarate', 'ferrous-fumarate'],
    ['Iodised Salt', 'iodised-salt'],
    ['Baking Powder', 'baking-powder'],
    ['Caffeine', 'caffeine'],
    ['Stevia', 'stevia'],
    ['Caramel Colour', 'caramel-colour'],
    ['Natural Identical Flavouring Substances', 'nature-identical-flavour'],
  ])('explains "%s"', (name, id) => {
    expect(words(`Sugar, ${name}, Oil`)).toEqual([id]);
  });
  it.each([
    'No added MSG',
    'NO MSG',
    'Free from BHA',
    'Without added sorbitol',
    'MSG-free',
    'send msg to us',
    'Marketed by Ajinomoto India Pvt Ltd',
    'Do not eat silica gel',
    'Starches, Caramel, Turmeric, Mixed spices',
    'Baking tray, soda water, sodium 200 mg',
  ])('finds nothing in "%s"', (text) => {
    expect(codes(text)).toEqual([]);
  });
  it('still finds an additive listed after a claim', () => {
    expect(codes('No added MSG. Ingredients: Salt, Disodium inosinate')).toEqual(['E631']);
    expect(codes('No preservatives, Baking soda')).toEqual(['E500']);
  });
  it('keeps offsets into the text when a name is split over two lines', () => {
    const text = 'Salt, Sodium\nBicarbonate, Sugar';
    const [m] = findAdditives(text, index).matches;
    expect(text.slice(m.start, m.end)).toBe('Sodium\nBicarbonate');
  });
});

describe('the name lists', () => {
  it('has a source for every name, and a code we hold', () => {
    for (const n of OTHER_NAMES) {
      expect(NAME_SOURCES[n.source], n.code).toBeTruthy();
      expect(index.byCode.has(n.code), n.code).toBe(true);
    }
  });
  it('finds every listed name as its own additive', () => {
    for (const { code, names } of OTHER_NAMES) for (const n of names) expect(codes(n), n).toEqual([code]);
  });
  it('never gives one name to two codes', () => {
    const owner = new Map<string, string>();
    for (const { code, names } of OTHER_NAMES)
      for (const n of names) {
        expect(owner.get(aliasKey(n)) ?? code, n).toBe(code);
        owner.set(aliasKey(n), code);
      }
  });
  it('leaves out FSSAI names that are too wide without their qualifier', () => {
    const of = (code: string) => fssaiAliases(india.additives.find((a) => a.code === code)!);
    expect(of('E1405')).toEqual([]);
    expect(of('E150a')).toEqual([]);
    expect(of('E469')).toEqual([]);
    expect(of('E296')).toEqual(['malic acid']);
  });
  it('lets search find an additive by these names', () => {
    for (const q of ['baking soda', 'msg', 'sodium hydrogen carbonate', 'glycerine'])
      expect(searchAdditives(index, q).length, q).toBeGreaterThan(0);
    expect(searchAdditives(index, 'baking soda')[0].code).toBe('E500');
  });
});
