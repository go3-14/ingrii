// Reads the test photos in real Chromium with the app's own scan code, so canvas, worker and engine are the
// ones a phone uses. Needs `chromium` on the PATH (or CHROMIUM=/path). Uses several tabs to finish sooner.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';

const TABS = Math.max(1, Math.min(5, Math.floor(os.cpus().length / 3)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function createBrowserReader({ parseNutrition }) {
  const server = await createServer({
    root: path.join(import.meta.dirname, '..'),
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1', watch: null, hmr: false },
  });
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ingrii-label-test-'));
  const chromium = spawn(
    process.env.CHROMIUM ?? 'chromium',
    ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: 'ignore' },
  );
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 80 && !fs.existsSync(portFile); i++) await sleep(250);
  const api = `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').split('\n')[0]}/json`;
  const requested = new Set();

  async function openTab() {
    const target = await (await fetch(`${api}/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (socket.onopen = r));
    const waiting = new Map();
    let id = 0;
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.method === 'Network.requestWillBeSent') requested.add(new URL(m.params.request.url).origin);
      waiting.get(m.id)?.(m);
      waiting.delete(m.id);
    };
    const call = (method, params = {}) =>
      new Promise((r) => {
        waiting.set(++id, r);
        socket.send(JSON.stringify({ id, method, params }));
      });
    await call('Network.enable');
    // An empty page of the same site: the app itself would start its own reader.
    await call('Page.navigate', { url: `${origin}robots-not-here.svg` });
    await sleep(500);
    return async (file, of) => {
      const url = `${origin}label-test/photos/${path.basename(file)}`;
      const code = `(async () => {
        const { fileToCanvas } = await import('/src/ocr/image.ts');
        const { recognise } = await import('/src/ocr/recognise.ts');
        const canvas = await fileToCanvas(await (await fetch('${url}')).blob());
        return (await recognise(canvas, '${of}')).text;
      })()`;
      const { result } = await call('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'failed');
      return result.result.value;
    };
  }
  const idle = await Promise.all(Array.from({ length: TABS }, openTab));
  return {
    parallel: TABS,
    async read(ingredients, nutrition) {
      const tab = idle.pop();
      try {
        const ingredientsText = await tab(ingredients, 'label');
        const nutritionText = await tab(nutrition, 'nutrition');
        return { ingredientsText, nutritionText, nutrition: parseNutrition(nutritionText) };
      } finally {
        idle.push(tab);
      }
    },
    async close() {
      console.log('servers contacted by the page:', [...requested].join(', '));
      const ended = new Promise((r) => chromium.once('exit', r));
      chromium.kill();
      await ended;
      await server.close();
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
