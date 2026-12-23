import * as ort from 'onnxruntime-web';
import engineUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { PaddleOcrService } from 'ppu-paddle-ocr/web';
import type { Read } from './quality';

/**
 * Runs PaddleOCR (PP-OCRv6 tiny) off the main thread. Every file comes from this app (see
 * scripts/prepare-ocr-assets.mjs): the library would otherwise fetch its models and engine from other servers.
 */
export type ToWorker = { id: number; type: 'start'; base: string } | { id: number; type: 'read'; image: ImageBitmap };
export type FromWorker = { id: number; read?: Read; error?: string };

let service: Promise<PaddleOcrService> | null = null;

async function start(base: string): Promise<PaddleOcrService> {
  ort.env.wasm.wasmPaths = { wasm: new URL(engineUrl, self.location.href).href };
  // More threads need response headers that a static host may not send.
  ort.env.wasm.numThreads = 1;
  const paddle = new PaddleOcrService({
    model: {
      detection: `${base}PP-OCRv6_tiny_det.ort`,
      recognition: `${base}PP-OCRv6_tiny_rec.ort`,
      charactersDictionary: `${base}ppocrv6_tiny_dict.txt`,
    },
    processing: { engine: 'canvas-native' },
    session: { executionProviders: ['wasm'], graphOptimizationLevel: 'all' },
  });
  await paddle.initialize();
  return paddle;
}

const reply = (message: FromWorker) => self.postMessage(message);

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === 'start') {
      service ??= start(data.base);
      await service;
      reply({ id: data.id });
      return;
    }
    if (!service) throw new Error('The reader has not started');
    const canvas = new OffscreenCanvas(data.image.width, data.image.height);
    canvas.getContext('2d')?.drawImage(data.image, 0, 0);
    data.image.close();
    const { text, lines } = await (await service).recognize(canvas);
    const parts = lines.flat().map((p) => ({ text: p.text, confidence: p.confidence }));
    reply({ id: data.id, read: { text, parts } });
  } catch (e) {
    if (data.type === 'start') service = null;
    reply({ id: data.id, error: e instanceof Error ? e.message : String(e) });
  }
};
