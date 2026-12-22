import type { AllergenHit } from '../analysis/flags';
import type { NutritionSummary } from '../nutrition/summary';
import { entriesOf, type Entry } from './explain';

export type Section = 'ingredients' | 'nutrition' | 'claims';
export const SECTIONS: Section[] = ['ingredients', 'nutrition', 'claims'];

export interface Highlight {
  id: string;
  title: string;
  /** Why it is here. Always given, so a point never looks like a verdict of ours. */
  why: string;
  section: Section;
  /** `avoid` only for something on the person's own list. */
  tone: 'avoid' | 'check' | 'none';
}

const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
const lower = (s: string) => s.toLowerCase();

/** The three things most worth knowing: the person's own list first, then the label's own facts. */
export function highlights(
  entries: Entry[],
  allergens: AllergenHit[],
  nutrition: NutritionSummary | null,
  /** Ticked claims that the label does not match, with the reason. */
  mismatches: { name: string; why: string }[] = [],
): Highlight[] {
  const out: Highlight[] = [];
  const additives = entriesOf(entries, 'additive');

  const avoided = additives.filter((e) => e.flag.level === 'avoid').map((e) => e.additive);
  if (avoided.length) {
    out.push({
      id: 'avoid',
      title: `Has ${list(avoided.map((a) => a.name))}`,
      why: 'On your avoid list.',
      section: 'ingredients',
      tone: 'avoid',
    });
  }
  if (allergens.length) {
    out.push({
      id: 'allergens',
      title: `Mentions ${list(allergens.map((a) => lower(a.label)))}`,
      why: 'On your allergen list. Always check the pack too.',
      section: 'ingredients',
      tone: 'avoid',
    });
  }

  if (mismatches.length) {
    out.push({
      id: 'claim',
      title: `The label does not match ${list(mismatches.map((m) => `“${m.name}”`))}`,
      why: mismatches[0].why,
      section: 'claims',
      tone: 'check',
    });
  }

  const high = nutrition?.rows.filter((r) => r.level === 'high' && r.amount) ?? [];
  if (nutrition && high.length) {
    out.push({
      id: 'high',
      title: `High in ${list(high.map((r) => lower(r.name)))}`,
      why: `By UK limits. ${high[0].name}: ${high[0].amount} in ${nutrition.scope}.`,
      section: 'nutrition',
      tone: 'check',
    });
  }

  const warned = additives.find((e) => e.additive.india?.labelWarnings.length);
  const warning = warned?.additive.india?.labelWarnings[0];
  if (warned && warning) {
    out.push({
      id: 'warning',
      title: `${warned.additive.name} comes with a required statement`,
      why: `FSSAI: “${warning.text}”`,
      section: 'ingredients',
      tone: 'check',
    });
  }

  const first = entries[0];
  if (first && first.kind !== 'additive' && !first.group) {
    out.push({
      id: 'first',
      title: `First on the list: ${lower(first.printed)}`,
      why: `Ingredients are listed by weight${first.percent === null ? '' : `, and this one is ${first.percent}%`}.`,
      section: 'ingredients',
      tone: 'none',
    });
  }
  if (additives.length) {
    const jobs = [...new Set(additives.flatMap((e) => e.additive.india?.jobs ?? []))].slice(0, 3);
    out.push({
      id: 'additives',
      title: `${additives.length} additive${additives.length === 1 ? '' : 's'}`,
      why: jobs.length ? `Used as ${list(jobs.map(lower))}.` : 'Tap one to see what it is.',
      section: 'ingredients',
      tone: 'none',
    });
  }
  const unknown = entriesOf(entries, 'unknown').length;
  if (unknown) {
    out.push({
      id: 'unknown',
      title: `${unknown} we don’t know yet`,
      why: 'Listed below, so nothing is hidden.',
      section: 'ingredients',
      tone: 'none',
    });
  }
  return out.slice(0, 3);
}
