// Self-hosts everything tesseract.js needs so OCR works offline and no image or text leaves the device:
//   worker script + wasm core  <- copied from node_modules
//   eng.traineddata            <- downloaded once from the official tesseract-ocr/tessdata_fast repo
// Output goes to public/tesseract/ (git-ignored). Runs before `dev` and `build`.
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const out = path.join(root, 'public/tesseract');
const nm = path.join(root, 'node_modules');
const LANG_URL = 'https://github.com/tesseract-ocr/tessdata_fast/raw/main/eng.traineddata';

fs.mkdirSync(path.join(out, 'core'), { recursive: true });
fs.mkdirSync(path.join(out, 'lang'), { recursive: true });

fs.copyFileSync(path.join(nm, 'tesseract.js/dist/worker.min.js'), path.join(out, 'worker.min.js'));
// The default engine is LSTM-only; tesseract.js picks the best of these three for the device.
for (const f of fs.readdirSync(path.join(nm, 'tesseract.js-core'))) {
  if (/^tesseract-core.*-lstm\.wasm\.js$/.test(f) || f === 'tesseract-core-lstm.wasm.js') {
    fs.copyFileSync(path.join(nm, 'tesseract.js-core', f), path.join(out, 'core', f));
  }
}

const lang = path.join(out, 'lang/eng.traineddata');
if (!fs.existsSync(lang) || fs.statSync(lang).size < 1_000_000) {
  console.log('downloading eng.traineddata from tessdata_fast ...');
  const res = await fetch(LANG_URL);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  fs.writeFileSync(lang, Buffer.from(await res.arrayBuffer()));
}
console.log('OCR assets ready in public/tesseract/');
