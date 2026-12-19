import { NUTRIENTS, type NutritionReading } from '../src/nutrition/types';

/** What is really printed on a pack. Items that cannot be read in the photo are left out. */
export interface Answer {
  code: string;
  /** "draft" until a person has compared it with the photo. */
  status: 'draft' | 'checked';
  ingredientsText: string;
  /** Additive codes printed on the pack, normalised: "E" + digits + optional letter. */
  additiveCodes: string[];
  nutrition: NutritionReading;
  notes?: string;
}

export interface Reading {
  ingredientsText: string;
  additiveCodes: string[];
  nutrition: NutritionReading;
}

/** right + wrong + missed = things printed on the pack. `invented` = things reported that are not there. */
export interface Tally {
  right: number;
  wrong: number;
  missed: number;
  invented: number;
}
export interface Score {
  nutrition: Tally;
  codes: Tally;
  names: Tally;
}

const tally = (): Tally => ({ right: 0, wrong: 0, missed: 0, invented: 0 });

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
const similar = (a: string, b: string) => 1 - distance(a, b) / Math.max(a.length, b.length, 1) >= 0.85;

/** Ingredient names without percentages, codes or punctuation. */
export function ingredientNames(text: string): string[] {
  return text
    .replace(/^\s*ingredients?\s*[:-]?/i, '')
    .split(/[,;:()[\]{}.&\n]|\band\b/i)
    .map((s) =>
      s
        .toLowerCase()
        .replace(/[^a-z\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((s) => s.length >= 4);
}

export function scoreReading(answer: Answer, reading: Reading): Score {
  const nutrition = tally();
  for (const n of NUTRIENTS) {
    const want = answer.nutrition.values[n];
    const got = reading.nutrition.values[n];
    if (want === null) {
      if (got !== null) nutrition.invented++;
    } else if (got === null) nutrition.missed++;
    else if (Math.abs(want - got) < 0.005) nutrition.right++;
    else nutrition.wrong++;
  }

  const codes = tally();
  const wantCodes = new Set(answer.additiveCodes);
  const gotCodes = new Set(reading.additiveCodes);
  for (const c of wantCodes) codes[gotCodes.has(c) ? 'right' : 'missed']++;
  for (const c of gotCodes) if (!wantCodes.has(c)) codes.invented++;

  const names = tally();
  const left = ingredientNames(reading.ingredientsText);
  for (const want of ingredientNames(answer.ingredientsText)) {
    const i = left.findIndex((got) => similar(want, got));
    if (i < 0) names.missed++;
    else {
      names.right++;
      left.splice(i, 1);
    }
  }
  names.invented = left.length;
  return { nutrition, codes, names };
}

export function addScores(scores: Score[]): Score {
  const total: Score = { nutrition: tally(), codes: tally(), names: tally() };
  for (const s of scores)
    for (const part of ['nutrition', 'codes', 'names'] as const)
      for (const k of ['right', 'wrong', 'missed', 'invented'] as const) total[part][k] += s[part][k];
  return total;
}

export const accuracy = (t: Tally) => t.right / Math.max(1, t.right + t.wrong + t.missed);
