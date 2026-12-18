import { createWorker, type Worker } from 'tesseract.js';

type Progress = (fraction: number, status: string) => void;

let worker: Promise<Worker> | null = null;
let onProgress: Progress | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

const IDLE_MS = 120_000;
const abs = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, location.href).href.replace(/\/$/, '');

function getWorker(): Promise<Worker> {
  worker ??= createWorker('eng', 1, {
    // Everything is self-hosted (see scripts/prepare-ocr-assets.mjs): no CDN, works offline.
    workerPath: abs('tesseract/worker.min.js'),
    corePath: abs('tesseract/core'),
    langPath: abs('tesseract/lang'),
    gzip: false,
    logger: (m) => onProgress?.(m.progress, m.status),
  }).catch((e: unknown) => {
    worker = null;
    throw e;
  });
  return worker;
}

/** Free the ~100 MB the engine holds once it has been idle for a while. */
function scheduleIdleShutdown() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const current = worker;
    worker = null;
    void current?.then((w) => w.terminate());
  }, IDLE_MS);
}

/** Starts the engine early so the first scan is quick, and so its files get cached for offline use. */
export async function warmUpOcr(): Promise<void> {
  clearTimeout(idleTimer);
  try {
    await getWorker();
  } finally {
    scheduleIdleShutdown();
  }
}

/** Reads the text in an image, on this device. `progress` gets 0..1 and a status string. */
export async function recognise(image: HTMLCanvasElement, progress?: Progress): Promise<string> {
  clearTimeout(idleTimer);
  onProgress = progress ?? null;
  try {
    const w = await getWorker();
    const { data } = await w.recognize(image);
    return data.text;
  } finally {
    onProgress = null;
    scheduleIdleShutdown();
  }
}
