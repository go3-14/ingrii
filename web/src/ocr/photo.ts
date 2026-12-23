/** Brightness of each pixel, 0 to 255, row by row. */
export interface Grey {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

const TILE = 32;
/** A tile with less contrast than this has no print to judge. */
const PRINT = 40;
/** As good as pure white: whatever was printed there is gone. */
const WHITE = 250;
/** A step this small between pixels is a glow, not the edge of something printed. */
const SOFT = 30;
/** White paper ends at print or at an edge. A reflection fades out, so this much of what surrounds it is a glow. */
const GLOW = 0.2;

/**
 * Set on the 74 photos of the label test and on readable ones we blurred, shook and overexposed
 * (`label-test/README.md`). They only warn: the person can always use the photo anyway.
 */
const BLURRY_BELOW = 0.2;
const GLARE_ABOVE = 0.03;

export interface Measures {
  /** How fast dark turns to light at the edges of the print, 0 to 1, in the sharper part of the photo. */
  sharpness: number;
  /** Part of the photo washed out by a reflection, 0 to 1. */
  glare: number;
}

/** The value that `part` of the counted pixels are at or below. */
function percentile(counts: Uint32Array, total: number, part: number): number {
  let left = total * part;
  for (let i = 0; i < counts.length; i++) if ((left -= counts[i]) <= 0) return i;
  return counts.length - 1;
}

export type PhotoProblem = 'blurry' | 'glare';

/** What is likely to spoil the reading, if anything. */
export function problemIn(photo: Grey): PhotoProblem | null {
  const { sharpness, glare } = measure(photo);
  return sharpness < BLURRY_BELOW ? 'blurry' : glare > GLARE_ABOVE ? 'glare' : null;
}

/** The value a quarter of the tiles are above. A blurred background behind a sharp pack does not lower it. */
const upper = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length * 0.75)] ?? 1;

export function measure({ width, height, data }: Grey): Measures {
  const cols = Math.floor(width / TILE);
  const rows = Math.floor(height / TILE);
  const pixels = TILE * TILE;
  // Apart, because a shaken photo is blurred in one direction only.
  const sharpAcross: number[] = [];
  const sharpDown: number[] = [];
  const white = new Uint8Array(cols * rows);
  const soft = new Uint8Array(cols * rows);
  const levels = new Uint32Array(256);
  const stepsAcross = new Uint32Array(256);
  const stepsDown = new Uint32Array(256);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      levels.fill(0);
      stepsAcross.fill(0);
      stepsDown.fill(0);
      let clipped = 0;
      let sum = 0;
      for (let y = row * TILE; y < (row + 1) * TILE; y++) {
        for (let x = col * TILE; x < (col + 1) * TILE; x++) {
          const i = y * width + x;
          const v = data[i];
          levels[v]++;
          sum += v;
          if (v >= WHITE) clipped++;
          if (x + 2 < width) stepsAcross[Math.abs(data[i + 2] - v)]++;
          if (y + 2 < height) stepsDown[Math.abs(data[i + 2 * width] - v)]++;
        }
      }
      const range = percentile(levels, pixels, 0.95) - percentile(levels, pixels, 0.05);
      const across = percentile(stepsAcross, pixels, 0.96);
      const down = percentile(stepsDown, pixels, 0.96);
      const tile = row * cols + col;
      if (range > PRINT) {
        sharpAcross.push(across / range);
        sharpDown.push(down / range);
      }
      if (clipped > 0.97 * pixels) white[tile] = 1;
      else if (Math.max(across, down) < SOFT && sum / pixels > 170) soft[tile] = 1;
    }
  }
  return { sharpness: Math.min(upper(sharpAcross), upper(sharpDown)), glare: glareIn(white, soft, cols, rows) };
}

/** Adds up the white patches that fade out at their edges. */
function glareIn(white: Uint8Array, soft: Uint8Array, cols: number, rows: number): number {
  const seen = new Uint8Array(white.length);
  let glare = 0;
  for (let start = 0; start < white.length; start++) {
    if (!white[start] || seen[start]) continue;
    const patch = [start];
    const around = new Set<number>();
    seen[start] = 1;
    for (const tile of patch) {
      const col = tile % cols;
      const row = Math.floor(tile / cols);
      for (const [c, r] of [
        [col - 1, row],
        [col + 1, row],
        [col, row - 1],
        [col, row + 1],
      ]) {
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const next = r * cols + c;
        if (!white[next]) around.add(next);
        else if (!seen[next]) {
          seen[next] = 1;
          patch.push(next);
        }
      }
    }
    const glowing = [...around].filter((t) => soft[t]).length;
    if (around.size && glowing / around.size >= GLOW) glare += patch.length;
  }
  return glare / Math.max(1, white.length);
}
