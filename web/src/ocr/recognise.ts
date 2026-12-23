import type { FromWorker, ToWorker } from './paddle.worker';
import { readAnyWayUp, type PhotoOf, type Read } from './quality';

type Message = ToWorker extends infer T ? (T extends { id: number } ? Omit<T, 'id'> : never) : never;

interface Engine {
  send: (message: Message, transfer?: Transferable[]) => Promise<Read>;
  stop: () => void;
}

const IDLE_MS = 120_000;
let engine: Promise<Engine> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

async function startEngine(): Promise<Engine> {
  const worker = new Worker(new URL('./paddle.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve: (read: Read) => void; reject: (e: Error) => void }>();
  let lastId = 0;
  const failAll = (reason: string) => {
    for (const w of waiting.values()) w.reject(new Error(reason));
    waiting.clear();
  };
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    const w = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error !== undefined) w?.reject(new Error(data.error));
    else w?.resolve(data.read ?? { text: '', parts: [] });
  };
  worker.onerror = (e) => {
    engine = null;
    failAll(e.message || 'The reader stopped');
  };
  const send: Engine['send'] = (message, transfer = []) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ ...message, id }, transfer);
    });
  const stop = () => {
    worker.terminate();
    failAll('The reader was stopped');
  };
  try {
    // Everything is self-hosted (see scripts/prepare-ocr-assets.mjs): no CDN, works offline.
    await send({ type: 'start', base: new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href });
  } catch (e) {
    stop();
    throw e;
  }
  return { send, stop };
}

function getEngine(): Promise<Engine> {
  engine ??= startEngine().catch((e: unknown) => {
    engine = null;
    throw e;
  });
  return engine;
}

/** Frees the engine's memory once it has been idle for a while. */
function scheduleIdleShutdown() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const current = engine;
    engine = null;
    void current?.then((e) => e.stop()).catch(() => undefined);
  }, IDLE_MS);
}

/** Starts the engine early so the first scan is quick, and so its files get cached for offline use. */
export async function warmUpOcr(): Promise<void> {
  clearTimeout(idleTimer);
  try {
    await getEngine();
  } finally {
    scheduleIdleShutdown();
  }
}

/** Reads the text in a photo, on this device. `onReading` is called once the engine is ready. */
export async function recognise(image: HTMLCanvasElement, of: PhotoOf, onReading?: () => void): Promise<Read> {
  clearTimeout(idleTimer);
  try {
    const { send } = await getEngine();
    onReading?.();
    return await readAnyWayUp(async (degrees) => {
      const turned = await createImageBitmap(turn(image, degrees));
      return send({ type: 'read', image: turned }, [turned]);
    }, of);
  } finally {
    scheduleIdleShutdown();
  }
}

function turn(image: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  if (degrees === 0) return image;
  const sideways = degrees % 180 !== 0;
  const canvas = document.createElement('canvas');
  canvas.width = sideways ? image.height : image.width;
  canvas.height = sideways ? image.width : image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  return canvas;
}
