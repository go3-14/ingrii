import { parseNutrition } from '../nutrition/parse';

export type PhotoOf = 'label' | 'nutrition';

const FOOD_WORDS = /ingredient|sugar|salt|flour|oil|milk|water|flavour|acidity|emulsifier|colour/gi;
/** With this much found, the photo is the right way up. */
export const ENOUGH = 3;

/** How much of what we look for is in the text. Used to tell which way up a photo is, never shown. */
export function found(text: string, of: PhotoOf): number {
  if (of === 'nutrition') return Object.values(parseNutrition(text).values).filter((v) => v !== null).length;
  return new Set((text.match(FOOD_WORDS) ?? []).map((w) => w.toLowerCase())).size;
}

/**
 * Reads a photo the way it was taken, then turned, until enough is found. People photograph packs sideways.
 * Returns the reading that found most.
 */
export async function readAnyWayUp(read: (degrees: number) => Promise<string>, of: PhotoOf): Promise<string> {
  let best = { text: '', count: -1 };
  for (const degrees of [0, 90, 270, 180]) {
    const text = await read(degrees);
    const count = found(text, of);
    if (count > best.count) best = { text, count };
    if (best.count >= ENOUGH) break;
  }
  return best.text;
}
