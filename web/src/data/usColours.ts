import type { DataSource } from './india';

/**
 * The names US labels print for certified colours, with the E number FDA lists for each. US labels may leave
 * out "FD&C" and "No." (21 CFR 101.22(k)(1)), so "Yellow 6" is INS 110. Green 3 is left out: FDA lists no
 * number for it.
 */
export const US_COLOURS: { name: string; code: string }[] = [
  { name: 'Blue 1', code: 'E133' },
  { name: 'Blue 2', code: 'E132' },
  { name: 'Red 3', code: 'E127' },
  { name: 'Red 40', code: 'E129' },
  { name: 'Yellow 5', code: 'E102' },
  { name: 'Yellow 6', code: 'E110' },
];

export const US_COLOURS_SOURCE: DataSource = {
  title: 'US FDA, Summary of Color Additives for Use in the United States, column "EEC#"',
  url: 'https://www.fda.gov/industry/color-additive-inventories/summary-color-additives-use-united-states-foods-drugs-cosmetics-and-medical-devices',
  checked: '2026-12-20',
};
