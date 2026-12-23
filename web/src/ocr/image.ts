import type { Grey } from './photo';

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

const MAX_SIDE = 2200;
const MIN_SIDE = 1400;

/** Draws (a crop of) an image onto a canvas sized for OCR: not huge, and not tiny. */
export function toCanvas(source: CanvasImageSource, srcW: number, srcH: number, crop?: Rect): HTMLCanvasElement {
  const r = crop ?? { x: 0, y: 0, w: srcW, h: srcH };
  const longest = Math.max(r.w, r.h);
  const scale = longest > MAX_SIDE ? MAX_SIDE / longest : longest < MIN_SIDE ? Math.min(2, MIN_SIDE / longest) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(r.w * scale));
  canvas.height = Math.max(1, Math.round(r.h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available in this browser');
  ctx.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Decodes a picked photo (respecting its EXIF rotation) into a canvas. */
export async function fileToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return toCanvas(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

/** The brightness of each pixel, for checking the photo before it is read. */
export function toGrey(canvas: HTMLCanvasElement): Grey {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available in this browser');
  const colours = ctx.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let i = 0, c = 0; i < data.length; i++, c += 4) {
    data[i] = 0.299 * colours[c] + 0.587 * colours[c + 1] + 0.114 * colours[c + 2];
  }
  return { width, height, data };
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
