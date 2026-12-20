// Add --rescore to score the saved readings again without reading any photos.
// Reads every test pack with one reader, scores it against label-test/answers/, and saves the result.
// Usage: node label-test/run.mjs browser       (the app's own scan code, in Chromium)
//        node label-test/run.mjs paddle        (or paddle-en, paddle-small: larger models)
//        node label-test/run.mjs claude-haiku-5-5     (sends the photos to the Claude API and costs money)
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { createBrowserReader } from './browser.mjs';
import { PADDLE_MODELS, createAiReader, createPaddleReader } from './readers.mjs';

const here = import.meta.dirname;
const readerName = process.argv[2];
if (!readerName) {
  console.error('usage: node label-test/run.mjs <browser | paddle | paddle-en | paddle-small | claude model id>');
  process.exit(1);
}

// Vite loads the app's own TypeScript, so the test uses exactly the code the app ships.
const vite = await createServer({
  root: path.join(here, '..'),
  configFile: false,
  server: { middlewareMode: true, ws: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
});
const load = (file) => vite.ssrLoadModule(file);
const [{ findAdditives }, { buildIndex }, { parseNutrition }, types, scoring] = await Promise.all([
  load('/src/matcher/matcher.ts'),
  load('/src/data/index.ts'),
  load('/src/nutrition/parse.ts'),
  load('/src/nutrition/types.ts'),
  load('/label-test/score.ts'),
]);
const index = buildIndex(JSON.parse(fs.readFileSync(path.join(here, '../public/data/additives.json'), 'utf8')));
const packs = JSON.parse(fs.readFileSync(path.join(here, 'packs.json'), 'utf8'));

const codesIn = (text) => {
  const found = findAdditives(text, index);
  return [
    ...new Set([...found.matches.filter((m) => m.via === 'code').map((m) => m.additive.code), ...found.unknownCodes]),
  ];
};

const rescore = process.argv.includes('--rescore');
const resultFile = path.join(here, 'results', `${readerName}.json`);
const saved = rescore ? JSON.parse(fs.readFileSync(resultFile, 'utf8')).rows : [];

const reader = rescore
  ? { parallel: 1 }
  : readerName === 'browser'
    ? await createBrowserReader({ parseNutrition })
    : PADDLE_MODELS[readerName]
      ? await createPaddleReader({ parseNutrition, model: readerName })
      : createAiReader(readerName, types.NUTRIENTS);

const rows = [];
const failures = [];
async function readPack(pack) {
  const answerFile = path.join(here, 'answers', `${pack.code}.json`);
  if (!fs.existsSync(answerFile)) return;
  const answer = JSON.parse(fs.readFileSync(answerFile, 'utf8'));
  const photo = (kind) => path.join(here, 'photos', `${pack.code}-${kind}.jpg`);
  const started = performance.now();
  try {
    if (rescore) {
      const old = saved.find((r) => r.code === pack.code);
      if (!old) throw new Error('no saved reading');
      const { nutritionText } = old.reading;
      const reading = {
        ...old.reading,
        additiveCodes: codesIn(old.reading.ingredientsText),
        nutrition: nutritionText === undefined ? old.reading.nutrition : parseNutrition(nutritionText),
      };
      rows.push({ ...old, answerStatus: answer.status, score: scoring.scoreReading(answer, reading), reading });
      return;
    }
    const { costUsd = 0, ...read } = await reader.read(photo('ingredients'), photo('nutrition'));
    const reading = { ...read, additiveCodes: codesIn(read.ingredientsText) };
    const seconds = (performance.now() - started) / 1000;
    rows.push({
      code: pack.code,
      name: pack.name,
      answerStatus: answer.status,
      seconds,
      costUsd,
      score: scoring.scoreReading(answer, reading),
      reading,
    });
  } catch (e) {
    failures.push({ code: pack.code, name: pack.name, error: String(e?.message ?? e) });
  }
}
// `--only <text>` reads just the packs whose barcode contains the text, for a quick try.
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
const queue = packs.filter((p) => p.code.includes(only));
await Promise.all(
  Array.from({ length: reader.parallel }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) await readPack(p);
  }),
);
await reader.close?.();
await vite.close();

if (rows.length === 0) {
  console.error('nothing was scored', failures);
  process.exit(1);
}
rows.sort((a, b) => a.code.localeCompare(b.code));
const total = scoring.addScores(rows.map((r) => r.score));
const mean = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
const summary = {
  reader: readerName,
  packs: rows.length,
  failed: failures.length,
  answersChecked: rows.filter((r) => r.answerStatus === 'checked').length,
  secondsPerPack: Number(mean((r) => r.seconds).toFixed(1)),
  usdPerPack: Number(mean((r) => r.costUsd).toFixed(5)),
  total,
};
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
fs.writeFileSync(resultFile, JSON.stringify({ summary, failures, rows }, null, 1) + '\n');

const pct = (t) => `${(scoring.accuracy(t) * 100).toFixed(0)}%`.padStart(4);
for (const r of rows) {
  const { nutrition: n, codes: c, names: i } = r.score;
  console.log(`${r.name.slice(0, 34).padEnd(35)} numbers ${pct(n)}  codes ${pct(c)}  names ${pct(i)}`);
}
for (const [part, t] of Object.entries(total)) {
  console.log(
    `${part.padEnd(10)}${pct(t)} right | ${t.right} right, ${t.wrong} wrong, ${t.missed} missed, ${t.invented} invented`,
  );
}
console.log(JSON.stringify({ ...summary, total: undefined }));
for (const f of failures) console.error(`failed: ${f.name}: ${f.error}`);
process.exitCode = failures.length ? 1 : 0;
