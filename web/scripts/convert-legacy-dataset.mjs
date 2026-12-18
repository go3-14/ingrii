// One-off converter: legacy Ingrii-website backend/data.js -> web/public/data/additives.json
//
// The legacy file is untrusted input, so it is parsed as data with JSON5 and never evaluated.
// This is a PROVISIONAL dataset: only mechanical normalisation happens here (trim, code casing,
// halal label mapping). Nothing is filled in or corrected; gaps stay null. A cleaned,
// source-cited dataset from the backend should replace it later.
//
// Usage: node scripts/convert-legacy-dataset.mjs <path-to-legacy-data.js> [out.json]
import fs from 'node:fs';
import path from 'node:path';
import JSON5 from 'json5';

const [, , inPath, outPathArg] = process.argv;
if (!inPath) {
  console.error('usage: node scripts/convert-legacy-dataset.mjs <legacy data.js> [out.json]');
  process.exit(1);
}
const outPath = outPathArg ?? path.join(import.meta.dirname, '../public/data/additives.json');

const text = fs
  .readFileSync(inPath, 'utf8')
  .replace(/^\s*const\s+footData\s*=\s*/, '')
  .replace(/\s*module\.exports\s*=\s*footData;?\s*$/, '');
const legacy = JSON5.parse(text);
if (!Array.isArray(legacy)) throw new Error('expected an array of additives');

const HALAL = { halal: 'halal', doubtful: 'doubtful', 'not halal': 'not-halal' };

/** "e407A" -> "E407a": prefix upper-case, trailing sub-code letter lower-case. */
function normaliseCode(raw) {
  const m = /^\s*E\s*(\d{3,4})([a-z])?\s*$/i.exec(String(raw));
  if (!m) throw new Error(`unexpected code: ${raw}`);
  return `E${m[1]}${(m[2] ?? '').toLowerCase()}`;
}
const clean = (v) => {
  if (v == null) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s === '' ? null : s;
};

const seen = new Map();
const additives = legacy.map((r, i) => {
  const code = normaliseCode(r.e_code);
  const issues = [];
  if (seen.has(code)) issues.push('duplicate-code');
  seen.set(code, (seen.get(code) ?? 0) + 1);
  const halal =
    HALAL[
      String(r.halal_status ?? '')
        .trim()
        .toLowerCase()
    ] ?? null;
  if (halal === null) issues.push('unknown-halal-label');
  return {
    // The legacy `id` column is not unique (ids 108-143 are reused), so use the row position instead.
    id: `legacy-${i + 1}`,
    code,
    name: clean(r.title) ?? code,
    info: clean(r.info),
    type: clean(r.e_type),
    halal,
    risk: clean(r.risk_factor),
    bannedIn: clean(r.countries_banned),
    issues,
  };
});
// Flag the first record of each duplicated code too, so both sides of a conflict are visible.
for (const a of additives)
  if (seen.get(a.code) > 1 && !a.issues.includes('duplicate-code')) a.issues.push('duplicate-code');

const dataset = {
  version: 'legacy-0',
  source: 'Notedpsyche/Ingrii-website@debugging backend/data.js (unverified, provisional)',
  additives,
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(dataset) + '\n');
const dupes = [...seen.values()].filter((n) => n > 1).length;
console.log(`wrote ${additives.length} additives to ${outPath} (${dupes} duplicated codes)`);
