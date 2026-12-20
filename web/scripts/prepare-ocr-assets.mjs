// Self-hosts the models the label reader needs, so it works offline and contacts no other server:
//   PP-OCRv6 tiny (finds the lines, then reads them) and its list of characters.
// Downloaded once from a fixed version and checked, into public/ocr/ (git-ignored). Runs before `dev` and
// `build`. The engine itself (a .wasm file) comes from node_modules and is bundled by Vite.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(import.meta.dirname, '../public/ocr');
const BASE = 'https://huggingface.co/snowfluke/ppu-paddle-ocr-models/resolve/b703cc4d45acb2fd6efa0f1de1abc2c6d2938730';
const FILES = [
  ['detection/ort/PP-OCRv6_tiny_det.ort', '2816e82d26a09d6af722492f80f3059d458377c084eca88f34d84ddf9b385580'],
  ['recognition/ort/PP-OCRv6_tiny_rec.ort', 'efc46adf1bde1e05b58748268abb0e71791bfa8616c435676bbca13d1ea47767'],
  ['recognition/ppocrv6_tiny_dict.txt', '2f3717bbd530b681b6db3be35cc485e8a41a932b9558b833986bf0894eb21f2d'],
];
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// An earlier version of this script put another engine here. Left behind, it would end up in the build.
fs.rmSync(path.join(import.meta.dirname, '../public/tesseract'), { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
await Promise.all(
  FILES.map(async ([file, hash]) => {
    const to = path.join(out, path.basename(file));
    if (fs.existsSync(to) && sha256(fs.readFileSync(to)) === hash) return;
    console.log(`downloading ${path.basename(file)} ...`);
    const res = await fetch(`${BASE}/${file}`);
    if (!res.ok) throw new Error(`download failed: ${res.status} ${file}`);
    const data = Buffer.from(await res.arrayBuffer());
    if (sha256(data) !== hash) throw new Error(`${file} is not the file we expect`);
    fs.writeFileSync(to, data);
  }),
);
console.log('OCR models ready in public/ocr/');
