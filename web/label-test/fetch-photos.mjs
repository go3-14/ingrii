// Downloads the test photos listed in packs.json into label-test/photos/ (git-ignored).
// Photos come from Open Food Facts (CC BY-SA). Runs slowly on purpose: their servers limit request rates.
// Usage: node label-test/fetch-photos.mjs
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const packs = JSON.parse(fs.readFileSync(path.join(here, 'packs.json'), 'utf8'));
const out = path.join(here, 'photos');
fs.mkdirSync(out, { recursive: true });

let failed = 0;
for (const pack of packs) {
  for (const [kind, url] of Object.entries(pack.photos)) {
    const file = path.join(out, `${pack.code}-${kind}.jpg`);
    if (fs.existsSync(file)) continue;
    const res = await fetch(url, { headers: { 'User-Agent': 'ingrii-label-test/0.1' } });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) {
      failed++;
      console.error(`failed ${res.status}: ${pack.name} ${kind}`);
    } else fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    await new Promise((r) => setTimeout(r, 500));
  }
}
console.log(failed ? `${failed} photos failed, run again to retry` : `photos ready for ${packs.length} packs`);
process.exitCode = failed ? 1 : 0;
