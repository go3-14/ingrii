#!/usr/bin/env node
/**
 * Finds candidate India vs abroad pairs (#6) in Open Food Facts and writes them to
 * docs/research/india-abroad-candidates.md. A research aid only: nothing here goes into the app.
 * A person checks every pair against real packs before it gets a `checkedOn` date in src/compare/pairs.ts.
 *
 *   node scripts/find-india-abroad-candidates.mjs [--cache <dir>]
 *
 * Open Food Facts allows about 10 searches a minute, so a full run takes about 5 minutes.
 * With --cache, answers are kept in <dir> and a second run takes seconds.
 * It sends only search words and a country, and a generic User-Agent.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Search words, for brands sold both in India and abroad. #6 names the first five as leads. */
const TERMS = [
  'maggi noodles',
  'kitkat',
  'oreo',
  'pringles',
  'fanta',
  'coca-cola',
  'sprite',
  'lays',
  'doritos',
  'cadbury dairy milk',
  'nutella',
  'kelloggs corn flakes',
  'horlicks',
  'tang',
  'heinz ketchup',
  'quaker oats',
  'snickers',
  'kinder joy',
  'red bull',
  'knorr soup',
];
/** The UK prints values per 100 g, as India does. US labels are per serving, so they are left out. */
const ABROAD = { tag: 'united-kingdom', label: 'UK' };
const FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'brands',
  'quantity',
  'countries_tags',
  'ingredients_text',
  'ingredients_text_en',
  'nutriments',
  'images',
].join(',');
const NUTRIENTS = [
  ['sugars_100g', 'Sugars'],
  ['salt_100g', 'Salt'],
  ['fat_100g', 'Fat'],
  ['saturated-fat_100g', 'Saturated fat'],
];
const SEARCH_GAP_MS = 6500;
const OUT = new URL('../../docs/research/india-abroad-candidates.md', import.meta.url);

const args = process.argv.slice(2);
const cacheAt = args.indexOf('--cache');
const cacheDir = cacheAt >= 0 ? args[cacheAt + 1] : null;
/** With --offline, use only cached answers: a search not in the cache counts as failed. */
const offline = args.includes('--offline');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastSearch = 0;

async function search(term, country) {
  const key = `${term}--${country}`.replace(/[^a-z0-9-]+/gi, '_');
  if (cacheDir) {
    try {
      return JSON.parse(await readFile(join(cacheDir, `${key}.json`), 'utf8'));
    } catch {
      /* not cached yet */
    }
  }
  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.search = new URLSearchParams({
    search_terms: term,
    tagtype_0: 'countries',
    tag_contains_0: 'contains',
    tag_0: country,
    page_size: '50',
    fields: FIELDS,
    json: '1',
  }).toString();
  if (offline) return null;
  let products = null;
  // The search server is often busy (503): wait longer each time, then give up on this search only.
  for (const backoff of [0, 20000, 45000]) {
    await sleep(Math.max(backoff, lastSearch + SEARCH_GAP_MS - Date.now()));
    lastSearch = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'food-label-research-script/0.1' } });
      if (res.ok) {
        products = (await res.json()).products ?? [];
        break;
      }
      process.stderr.write(`(${res.status}) `);
    } catch (e) {
      process.stderr.write(`(${e.message}) `);
    }
  }
  if (products === null) return null;
  if (cacheDir) {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(join(cacheDir, `${key}.json`), JSON.stringify(products));
  }
  return products;
}

const nameOf = (p) => (p.product_name_en || p.product_name || '').trim();
/** Words in brand names that say nothing about the brand. */
const GENERIC = new Set([
  'the',
  'company',
  'foods',
  'food',
  'india',
  'ltd',
  'limited',
  'pvt',
  'uk',
  'sa',
  'sas',
  'inc',
]);
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1),
  );
function likeness(a, b) {
  const x = words(a);
  const y = words(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (new Set([...x, ...y]).size || 1);
}

/** Upload date of the photo chosen for a part ("ingredients", "nutrition", "front"), in any language. */
function photoDate(p, part) {
  const images = p.images ?? {};
  const chosen = Object.keys(images).find((k) => k === part || k.startsWith(`${part}_`));
  const id = chosen && images[chosen]?.imgid;
  const t = id ? images[id]?.uploaded_t : null;
  return t ? new Date(Number(t) * 1000).toISOString().slice(0, 10) : null;
}

function describe(p) {
  const n = p.nutriments ?? {};
  const values = Object.fromEntries(NUTRIENTS.map(([k]) => [k, typeof n[k] === 'number' ? n[k] : null]));
  const photos = {
    front: photoDate(p, 'front'),
    ingredients: photoDate(p, 'ingredients'),
    nutrition: photoDate(p, 'nutrition'),
  };
  const ingredients = (p.ingredients_text_en || p.ingredients_text || '').trim();
  return {
    code: p.code,
    name: nameOf(p),
    brands: words(p.brands ?? ''),
    quantity: p.quantity || null,
    ingredients,
    values,
    photos,
    complete:
      ingredients.length > 0 &&
      values['sugars_100g'] !== null &&
      values['salt_100g'] !== null &&
      Boolean(photos.ingredients && photos.nutrition),
  };
}

const today = new Date();
const ageYears = (d) => (d ? (today - new Date(d)) / (365.25 * 24 * 3600 * 1000) : Infinity);
const oldest = (photos) => Math.max(ageYears(photos.ingredients), ageYears(photos.nutrition));
const fmt = (v) => (v === null ? 'not listed' : `${Math.round(v * 100) / 100} g`);
const link = (code) => `https://world.openfoodfacts.org/product/${code}`;

async function main() {
  const report = [];
  for (const term of TERMS) {
    process.stderr.write(`${term}… `);
    const foundIndia = await search(term, 'india');
    const foundAbroad = await search(term, ABROAD.tag);
    if (!foundIndia || !foundAbroad) {
      report.push({ term, failed: true, india: 0, abroad: 0, pairs: [] });
      process.stderr.write('search failed\n');
      continue;
    }
    const india = foundIndia
      // GS1 India barcodes start with 890: these packs were made for India, not imported.
      .filter((p) => String(p.code).startsWith('890') && nameOf(p))
      .map(describe);
    const abroad = foundAbroad.filter((p) => !String(p.code).startsWith('890') && nameOf(p)).map(describe);
    const pairs = [];
    for (const a of india) {
      let best = null;
      for (const b of abroad) {
        // Only the same brand: a name such as "Greek Yogurt" alone says nothing.
        if (![...a.brands].some((w) => b.brands.has(w) && !GENERIC.has(w))) continue;
        const score = likeness(a.name, b.name);
        if (!best || score > best.score) best = { b, score };
      }
      if (best && best.score >= 0.25) pairs.push({ a, b: best.b, score: best.score });
    }
    pairs.sort(
      (x, y) =>
        Number(y.a.complete && y.b.complete) - Number(x.a.complete && x.b.complete) ||
        y.score - x.score ||
        Math.max(oldest(x.a.photos), oldest(x.b.photos)) - Math.max(oldest(y.a.photos), oldest(y.b.photos)),
    );
    report.push({ term, india: india.length, abroad: abroad.length, pairs: pairs.slice(0, 3) });
    process.stderr.write(`${india.length} India, ${abroad.length} ${ABROAD.label}, ${pairs.length} pairs\n`);
  }
  await writeFile(OUT, render(report));
  process.stderr.write(`Wrote ${OUT.pathname}\n`);
}

function side(label, p) {
  const ph = p.photos;
  return [
    `- **${label}:** [${p.name}](${link(p.code)}) (${p.code}${p.quantity ? `, ${p.quantity}` : ''})`,
    `  - Photos: ingredients ${ph.ingredients ?? 'none'}, nutrition ${ph.nutrition ?? 'none'}, front ${ph.front ?? 'none'}`,
    `  - Per 100 g: ${NUTRIENTS.map(([k, l]) => `${l} ${fmt(p.values[k])}`).join(', ')}`,
    `  - Ingredients: ${p.ingredients ? p.ingredients.replace(/\s+/g, ' ').slice(0, 400) + (p.ingredients.length > 400 ? '…' : '') : 'not listed'}`,
  ].join('\n');
}

function render(report) {
  const complete = report.flatMap((r) => r.pairs).filter((p) => p.a.complete && p.b.complete);
  const recent = complete.filter((p) => Math.max(oldest(p.a.photos), oldest(p.b.photos)) <= 2);
  const lines = [
    '# India vs abroad: candidate pairs from Open Food Facts',
    '',
    `Made by \`web/scripts/find-india-abroad-candidates.mjs\` on ${today.toISOString().slice(0, 10)}. Research for #6: **none of these is checked.**`,
    '',
    '- Every pair is a "closest match" found by name. A person must compare the real packs (or current photos of both) before a pair gets a `checkedOn` date, and only then may it be called the same product.',
    '- India side: barcodes starting 890 (GS1 India), so packs made for India. Abroad side: sold in the UK, which prints values per 100 g as India does.',
    '- Values are as Open Food Facts holds them, per 100 g. They may be old or typed wrongly: check them against the photos.',
    '- Data from [Open Food Facts](https://world.openfoodfacts.org), under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/); photos under CC BY-SA.',
    '',
    `**Summary:** ${report.length} brands searched. ${complete.length} pairs have an ingredient list, sugar and salt values, and ingredient and nutrition photos on both sides; ${recent.length} of them have photos from the last 2 years on both sides.`,
    '',
    '## Brands with no pair found',
    '',
    ...report
      .filter((r) => r.pairs.length === 0 && !r.failed)
      .map((r) => `- ${r.term}: ${r.india} made-for-India products, ${r.abroad} UK products in Open Food Facts`),
    '',
    ...(report.some((r) => r.failed)
      ? [
          '## Searches that failed',
          '',
          'Open Food Facts did not answer, so these are unknown, not empty. Run the script again later.',
          '',
          ...report.filter((r) => r.failed).map((r) => `- ${r.term}`),
          '',
        ]
      : []),
  ];
  for (const r of report.filter((x) => x.pairs.length > 0)) {
    lines.push(
      `## ${r.term}`,
      '',
      `${r.india} made-for-India products and ${r.abroad} UK products found. Best matches by name:`,
      '',
    );
    for (const p of r.pairs) {
      const status = p.a.complete && p.b.complete ? 'complete on both sides' : 'missing data on one side';
      lines.push(`### ${p.a.name} / ${p.b.name}`, '', `Name match ${Math.round(p.score * 100)}%, ${status}.`, '');
      lines.push(side('India', p.a), side('UK', p.b), '');
    }
  }
  return lines.join('\n');
}

await main();
