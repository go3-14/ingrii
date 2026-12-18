const PRODUCT_BARCODE = /^\d{8,14}$/;

/** Reads a product barcode from a canvas. Returns digits, or null if there is none. */
export type BarcodeReader = (canvas: HTMLCanvasElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
type NativeDetectorCtor = new (opts: { formats: string[] }) => NativeDetector & object;

/** Prefers the browser's built-in detector; falls back to ZXing (loaded only when needed). */
export async function createBarcodeReader(): Promise<BarcodeReader> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
  if (Native) {
    try {
      const detector = new Native({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      return async (canvas) => {
        const found = await detector.detect(canvas);
        return found.map((f) => f.rawValue).find((v) => PRODUCT_BARCODE.test(v)) ?? null;
      };
    } catch {
      /* unsupported format list: use ZXing */
    }
  }
  const { BrowserMultiFormatOneDReader } = await import('@zxing/browser');
  const reader = new BrowserMultiFormatOneDReader();
  return async (canvas) => {
    try {
      const text = reader.decodeFromCanvas(canvas).getText();
      return PRODUCT_BARCODE.test(text) ? text : null;
    } catch {
      return null; // "not found" is the normal result for most frames
    }
  };
}
