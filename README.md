# Ingrii

Scan a food label and see what its additives are. Point your phone at an ingredient list (or a barcode); Ingrii reads the text **on your device**, finds the E-numbers and additive names in it, and shows what each one is, with notes on halal status and restrictions. Flags are tailored to a profile you set (halal, additives to avoid, allergens).

- Works offline once installed (it is a PWA).
- Photos never leave the phone. Text recognition runs in the browser.
- No account. Your profile and scan history stay in the browser.

> **Status: work in progress.** The app works end to end, but the additive data is a **provisional, unverified copy of the old dataset** (588 entries, no sources). A cleaned, source-cited dataset is planned and will replace it. Treat everything shown as information, not medical or religious advice.

## Run it

Requires Node 24 and npm.

```sh
cd web
npm ci
npm run dev        # http://localhost:5173  (the camera needs localhost or https)
```

The first `dev` or `build` downloads the label reading models (PP-OCRv6 tiny, about 6 MB, Apache-2.0) from a fixed version on [Hugging Face](https://huggingface.co/snowfluke/ppu-paddle-ocr-models), checks them and puts them in `web/public/ocr/` (git-ignored).

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm run preview` | Production build, and serve it (the offline cache only works from a build) |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | TypeScript, oxlint, Prettier |

CI runs the same checks on every pull request (`.github/workflows/ci.yml`), and publishes `main` to the [test version](https://go3-14.github.io/ingrii/).

## How it works

```
photo or camera frame -> crop and resize -> PaddleOCR (in a worker, on-device)
barcode -> Open Food Facts (only the barcode is sent) -> ingredient text
                                   |
                                   v
text -> matcher (E-numbers, INS, names) -> additive records -> flags from your profile -> results
```

```
web/src/
  matcher/    finds additives in text (codes like "E 330", "INS-471", "E150a", "(322, 471)", OCR slips, names)
  data/       dataset types, index and search
  analysis/   profile, flags (avoid / check), allergen keywords
  ocr/        image sizing and the PaddleOCR worker
  barcode/    barcode reading (native BarcodeDetector, falling back to ZXing) and Open Food Facts lookup
  camera/     camera hook
  state/      app state, profile (localStorage), history (IndexedDB)
  pages/      Scan, Results, Additive detail, History and search, Profile
web/scripts/  OCR asset download, legacy dataset converter
docs/research/  background research notes
```

The matcher is the core and is the best-tested part (`web/src/matcher/matcher.test.ts`). It matches whole codes only (E100 never matches inside E1000) and reads bare numbers only inside brackets.

## Data

`web/public/data/additives.json` was generated from the old project's dataset by `web/scripts/convert-legacy-dataset.mjs`. The converter only normalises (trims, fixes code casing, maps halal labels); it never fills gaps. Known problems, kept visible in the data as `issues`:

- 27 codes appear more than once, with conflicting entries (the first is shown).
- Risk notes are missing for 369 entries and ban lists for 412.
- Halal is "doubtful" for 391 of 588 entries, so turning on the halal profile flags most additives for "check".
- No entry records a source.

The app reads data through `web/src/data/index.ts`, so the dataset can be replaced without touching the screens.

## Contributing

Work on a branch and open a pull request into `main`. Keep `npm test`, `npm run lint`, `npm run typecheck` and `npm run format:check` green.
