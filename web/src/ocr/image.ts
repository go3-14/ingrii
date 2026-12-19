export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The part of a video that an `object-fit: cover` preview shows, narrowed to a guide frame
 * given as fractions of the preview box. Returns pixels of the video itself.
 */
export function guideInVideo(video: { w: number; h: number }, box: { w: number; h: number }, guide: Rect): Rect {
  const scale = Math.max(box.w / video.w, box.h / video.h);
  const visW = box.w / scale;
  const visH = box.h / scale;
  const offX = (video.w - visW) / 2;
  const offY = (video.h - visH) / 2;
  return { x: offX + guide.x * visW, y: offY + guide.y * visH, w: guide.w * visW, h: guide.h * visH };
}

/** Greyscale + contrast stretch between the 2nd and 98th brightness percentiles. Edits RGBA in place. */
export function enhancePixels(rgba: Uint8ClampedArray): void {
  const hist = new Uint32Array(256);
  const total = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const l = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
    rgba[i] = l;
    hist[l]++;
  }
  const at = (fraction: number) => {
    let seen = 0;
    for (let v = 0; v < 256; v++) {
      seen += hist[v];
      if (seen >= total * fraction) return v;
    }
    return 255;
  };
  const low = at(0.02);
  const high = at(0.98);
  const span = high - low;
  for (let i = 0; i < rgba.length; i += 4) {
    const v = span < 8 ? rgba[i] : Math.max(0, Math.min(255, ((rgba[i] - low) * 255) / span));
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
    rgba[i + 3] = 255;
  }
}

const MAX_SIDE = 2200;
const MIN_SIDE = 1400;

/** Draws (a crop of) an image onto a canvas sized for OCR: not huge, and not tiny. */
export function toCanvas(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  crop?: Rect,
  enhance = true,
): HTMLCanvasElement {
  const r = crop ?? { x: 0, y: 0, w: srcW, h: srcH };
  const longest = Math.max(r.w, r.h);
  const scale = longest > MAX_SIDE ? MAX_SIDE / longest : longest < MIN_SIDE ? Math.min(2, MIN_SIDE / longest) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(r.w * scale));
  canvas.height = Math.max(1, Math.round(r.h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available in this browser');
  ctx.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
  if (enhance) {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    enhancePixels(img.data);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

/** Decodes a picked photo (respecting its EXIF rotation) into a canvas. */
export async function fileToCanvas(file: Blob, enhance = true): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return toCanvas(bitmap, bitmap.width, bitmap.height, undefined, enhance);
  } finally {
    bitmap.close();
  }
}

/** A small copy to show beside the reading. Held in memory only, never saved. */
export function toPreview(canvas: HTMLCanvasElement, maxSide = 1400): string {
  const scale = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(canvas.width * scale));
  small.height = Math.max(1, Math.round(canvas.height * scale));
  small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height);
  return small.toDataURL('image/jpeg', 0.8);
}
