import { parseNutrition } from '../nutrition/parse';

export type PhotoOf = 'label' | 'nutrition';

const FOOD_WORDS = /ingredient|sugar|salt|flour|oil|milk|water|flavour|acidity|emulsifier|colour/gi;
/** With this much found, the photo is the right way up. */
export const ENOUGH = 3;

/** What the reader made of a photo. */
export interface Read {
  text: string;
  /** The pieces the text was put together from, in order, with how sure the reader was of each (0 to 1). */
  parts: { text: string; confidence: number }[];
}

/** How much of what we look for is in the text. Used to tell which way up a photo is, never shown. */
export function found(text: string, of: PhotoOf): number {
  if (of === 'nutrition') return Object.values(parseNutrition(text).values).filter((v) => v !== null).length;
  return new Set((text.match(FOOD_WORDS) ?? []).map((w) => w.toLowerCase())).size;
}

/**
 * Reads a photo the way it was taken, then turned, until enough is found. People photograph packs sideways.
 * Returns the reading that found most.
 */
export async function readAnyWayUp(read: (degrees: number) => Promise<Read>, of: PhotoOf): Promise<Read> {
  let best = { read: { text: '', parts: [] } as Read, count: -1 };
  for (const degrees of [0, 90, 270, 180]) {
    const result = await read(degrees);
    const count = found(result.text, of);
    if (count > best.count) best = { read: result, count };
    if (best.count >= ENOUGH) break;
  }
  return best.read;
}
