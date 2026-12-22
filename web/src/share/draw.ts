import { layoutCard, type ShareInput, type TextStyle } from './card';

const font = ({ size, weight, display }: TextStyle) =>
  `${weight} ${size}px ${display ? "'Baloo 2 Variable', " : ''}'Inter Variable', system-ui, sans-serif`;

/** Draws the share picture on this device. Nothing is sent anywhere. */
export async function drawShareImage(input: ShareInput): Promise<Blob> {
  // A canvas does not wait for web fonts. A missing font falls back to the system one.
  await Promise.all(
    [font({ size: 40, weight: 700, display: true }), font({ size: 40, weight: 400 })].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  );
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  const card = layoutCard(input, (text, style) => {
    ctx.font = font(style);
    return ctx.measureText(text).width;
  });
  canvas.width = card.width;
  canvas.height = card.height;
  ctx.textBaseline = 'middle';
  for (const s of card.shapes) {
    ctx.fillStyle = s.color;
    if (s.kind === 'box') {
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, s.w, s.h, s.radius ?? 0);
      ctx.fill();
    } else {
      ctx.font = font(s.style);
      ctx.fillText(s.text, s.x, s.y + (s.style.size * 1.35) / 2);
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'),
  );
}
