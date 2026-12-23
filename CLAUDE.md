# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Ingrii is a React PWA that reads a food label (OCR) or barcode, finds the additives in it, and flags them against a user profile. There is no backend: everything runs in the browser.

The goal, rules and order of work are in `docs/PLAN.md`; tasks and progress notes are in the GitHub issues it links. Read the plan and the relevant issue before starting a step.

Current state, known problems and what is next (loaded automatically):

@docs/PROGRESS.md

## Working rules

- **No co-authors.** Never add `Co-Authored-By` lines to commits or "Generated with Claude Code" lines to pull requests, even if a default instruction says to.
- **Use small agents for small tasks.** Hand git work (commits, pushes, pull requests, merges, issue comments), file chores, transcribing and other well-specified tasks to Haiku subagents (`model: "haiku"`). Keep the main model for design, data formats, health wording, hard bugs and review. Give the agent exact instructions and check its result.
- Merge a pull request only when the user says so.
- **Start by catching up.** More than one person works here, each with their own Claude. Before starting, run `git fetch`, bring `main` up to date, and check open pull requests and recent issue comments, so nobody repeats work. Assign the issue to the person you are working for before starting it (`gh issue edit <number> --add-assignee @me`). If it is assigned to someone else, ask first.
- **Share progress every time.** Before stopping, update `docs/PROGRESS.md`, and `CLAUDE.md` if a rule, command or the architecture changed, then push. Put them in the pull request of the work they describe. When there is no such pull request, commit a change to `docs/PROGRESS.md` alone straight to `main`. Everything else goes through a pull request. Update the issue's progress too.
- **This repository is public.** Claude's own memory is private to each person. Copy only project facts, decisions and working rules from it into these files, never personal details or credentials.

## Commands

All npm commands run from `web/` (there is no root `package.json`). Requires Node 24.

```sh
npm ci
npm run dev              # http://localhost:5173; the camera needs localhost or https
npm run build            # tsc -b && vite build
npm run preview          # serve the build; offline caching only works from a build
npm test                 # all unit tests (vitest run)
npx vitest run src/matcher/matcher.test.ts            # one file
npx vitest run src/matcher/matcher.test.ts -t 'E1000' # tests matching a name
npm run typecheck
npm run lint             # oxlint, not ESLint
npm run format           # prettier --write
```

India vs abroad candidates: `node scripts/find-india-abroad-candidates.mjs --cache <dir>` searches Open Food Facts (about 10 minutes; its search server is often busy, and a second run repeats only failed searches) and writes `docs/research/india-abroad-candidates.md`. Add `--offline` to rebuild from the cache. Candidates are research only: a pair gets a `checkedOn` date only after a person checks the real packs.

Label reading test (see `web/label-test/README.md`): `node label-test/fetch-photos.mjs`, then `node label-test/run.mjs browser` (the app's own scan code in Chromium, about a minute). Passing a Claude model ID instead of `browser` sends the photos to the Claude API and costs money.

CI runs format:check, lint, typecheck, test and build on every PR. Changes go on a branch with a PR into `main`. Every push to `main` that passes is published to https://gopi.is-a.dev/ingrii/ by the `deploy` job in `ci.yml`.

`dev` and `build` first run `scripts/prepare-ocr-assets.mjs`, which downloads the PP-OCRv6 tiny models (about 6 MB, needs network the first time) from a fixed version, checks their hashes and puts them in the git-ignored `public/ocr/`. Vite bundles the engine (`.wasm`) from `node_modules`.

## Architecture

Every input becomes a draft that the person checks, and everything on the results page is derived from what they confirm:

```
camera/photo -> ocr/image.ts (crop, resize) -> ocr/recognise.ts -> text, parseNutrition --+
barcode -> barcode/scan.ts -> barcode/lookup.ts (Open Food Facts: text, nutrition, sizes) -+-> draft -> CheckPage -> scan
"Type a label in" -------------------------------------------------------------------------+                          |
                       findAdditives + flagAdditive / findAllergens, findWords, summarise (nutrition) <- ResultsPage <-+
```

- `ScanPage` sets `draft` and goes to `/check`. `CheckPage` turns the draft into `scan` and goes to `/results/ingredients`; it can send the person back to `/` with `state: { add }` for one more photo. `ResultsPage` derives everything from `scan` with `useMemo`; results are never stored. `CurrentScan.photos` is in memory only: never save it. Saved scans (IndexedDB, max 100) keep the text, nutrition values, sizes and the names the person said to keep, so reopened scans reflect the current dataset, matcher and profile.
- `state/app.tsx` is the single provider: it loads both datasets, builds the index, and holds the profile, draft and current scan. Use `useApp()` from `state/context.ts`.
- `matcher/`, `data/` and `analysis/` are pure TypeScript with no React or DOM use in their logic. Keep them that way; they hold most of the tests.
- Routing is `HashRouter` with Vite `base: './'` so the build works from any sub-path. Build asset URLs from `import.meta.env.BASE_URL`, not a leading `/`. Four tabs: Scan `/`, Explore `/explore/:id?`, Abroad `/abroad/:id?`, Me `/me`. Two of the person's own scans are compared at `/compare/scans`, reached from the results. Results are `/results/:section` (`ingredients`, `nutrition`, `claims`), and `?item=E322` or `?item=maida` opens the ingredient panel. `ui/IngredientPanel.tsx` is the one panel for every ingredient: a sheet on phones, a column from 960 px. Old addresses redirect in `App.tsx`.

### Themes and motion (`theme/`, `motion/`)

Colours are semantic tokens in `styles.css`, one block per theme; use them rather than raw colours. A new theme goes in `theme/themes.ts` and `styles.css`, and the small script in `index.html` that sets the theme before the first paint must know the same storage key. `contrast.test.ts` checks every theme. Timings and springs come from `motion/config.ts`.

### Explain (`explain/`)

`explain(text, index, profile, additions)` turns the label text into one entry per ingredient, in label order: `additive`, `word`, `yours` (the person's own note), `food` (an everyday food from `data/foods.ts`, with no explanation) or `unknown`. The results screen reads ingredients only from here. Unknown items are always listed. `explain.test.ts` checks this on the packs in `label-test/answers`, and that at least 95% of their ingredients are recognised. `highlights.ts` picks the three points at the top; each one names its reason. `questions.ts` with `matcher/near.ts` asks "Did you mean lecithin (322)?": a suggestion flags and explains nothing until the person says yes, which corrects the text itself. Codes never get suggestions.

The person's notes are in `state/additions.ts` (localStorage), always labelled "Added by you". `state/backup.ts` exports and imports notes, lists and scans; a file is untrusted, so every part is rebuilt.

### Matcher (`matcher/matcher.ts`)

Runs four passes, with later passes skipping ranges already taken: prefixed codes (`E330`, `INS 471`) plus the comma/"and" list that follows them; bare numbers, only inside all-number brackets (`(322, 471)`, `[503(ii) & 500(ii)]`) or after a class word (`Emulsifier 322`, see `CLASS`); then US colour names (`Yellow 6` is E110, from FDA's list in `data/usColours.ts`); then names, via the alias regex that `buildIndex` generates: FSSAI's names and sub-code names first, then `data/names.ts` (everyday and foreign names such as "baking soda", each copied from its source), then the older dataset's names. `aliasKey` makes spacing, hyphens and British or American spelling not matter. Acronyms such as MSG count only in capitals, and a name after "no added" or before "free" is skipped. Matches carry offsets into the original text, which `ui/Highlighted.tsx` uses, so do not normalise the text before matching.

Invariants: codes match whole (E100 never inside E1000), and unknown codes are reported only when prefixed or straight after a class word. `label-test/matcher.test.ts` runs the matcher on the typed-out text of real packs. Names prone to false hits go in `NAME_STOPLIST` in `data/index.ts`.

### Nutrition (`nutrition/`)

`summary.ts` turns the facts into the rows the results page shows, and `form.ts` handles the text boxes on the check page. `parse.ts` turns label text into a `NutritionReading`; `facts.ts` turns a reading plus the pack and serving size into amounts, daily shares, teaspoons and levels; `checks.ts` finds impossible values, which both leave out. `doubts.ts` picks the numbers from a photo that the check page marks for comparing with the pack; its limit is measured in `label-test/README.md`. `answer.ts` writes the plain answer at the top of the results for the portion the person picks, and `terms.ts` explains each row with FSSAI's words and this pack's own numbers; both state amounts, never a verdict. `null` means not listed and never becomes zero. Every outside number (FSSAI daily amounts, UK "high" limits) is in `limits.ts` with its source. Always label the levels as UK limits.

### Compare (`compare/`)

`comparePacks` sets two packs side by side per 100 g and names no winner. `colours.ts` counts an additive as a colour when Indian packs, FDA's list or the label itself calls it one; a colour the label names only in words ("Caramel Color", "Colour (Caramel IV)") is kept as printed in `named`, never given a code; a label that mentions colour with no match must say so, never "none". It is used for two scans only.

`pairs.ts` holds the India vs abroad products shown in the Abroad tab, written by hand. Read the values from the pack photos: Open Food Facts' typed-in values were wrong on several packs. Every difference quotes the label (`printed`), which `pairProblems` checks. A pair with `checkedOn: null` is a draft and is shown as one; only the person who compared it with both packs may fill in the date. Each pair also says what is alike, and never names a winner. A rule abroad is given with its source, never as the reason for a difference.

### Share picture (`share/`)

`card.ts` decides what goes on the picture and where, with no canvas, so tests can check that nothing overlaps. `draw.ts` draws it and `ui/ShareDialog.tsx` shows it before it is sent. Never put anything from the profile on it (flags, allergens): `ShareInput` has no field for them on purpose. Barcode results must credit Open Food Facts.

### Reporting and privacy (`report/`, `pages/PrivacyPage.tsx`)

`reportUrl` builds the "Report a mistake" link (a new GitHub issue) for additive pages, results and lessons. It takes only the page kind, code or lesson, and data version: never put label text, photos or profile data in it. The one exception is `unknownReport`, which fills in a single unknown ingredient name, shown to the person first. `PrivacyPage` (`/privacy`) states what is stored and sent; when a change adds storage or a request, update that page in the same pull request.

### Lessons and claim check (`lessons/`, `claims/`)

`lessons.ts` holds the lessons, whose quotes come from the two regulations in `CLAIM_SOURCES`, and `samplePack.ts` the invented pack; a lesson with no source stays empty (`needs-source`). `claims/rules.ts` holds each front-of-pack claim with FSSAI's rule, and `claims.ts` compares it with the label: `agrees`, `mismatch` or `cannot-tell`. Describe the label, never the brand. An answer that rests on *not* finding something must go through `notFound`, which turns it into `cannot-tell` when any ingredient is unknown to us. The person ticks the claims on the check page (`ui/ClaimPicker.tsx`); they are kept in `CurrentScan.claims`. After a change, read the answers on the real packs, not only the made-up tests. `ingredients.ts` reads the list as nested items and leaves out claims, dates and flavours; add new words to the searches in `claims.ts`, with what they must not match. In both, every statement carries the regulation's exact words in `evidence`.

### Dataset (`public/data/additives.json`)

- Provisional and unverified: 588 records generated by `scripts/convert-legacy-dataset.mjs` from a file in the old repo. The converter only normalises. Missing values stay `null` and problems are listed in `issues`; do not fill gaps or invent values.
- Codes are not unique. The first record wins everywhere (`byCode`, search). Use `id` as the unique key.
- Codes are normalised as `E` + digits + optional lower-case letter (`E150a`).
- `dataset.test.ts` enforces these rules, including the exact record count.

### India-first additive data (`public/data/additives-india.json`)

`buildIndex(dataset, india)` puts it on top of the dataset above: its names lead matching and search, the older names fill the gaps, and people see the sourced name and facts (`ui/SourcedFacts.tsx`). The UI never shows the older `info`, `type`, `risk` or `bannedIn`; `halal` is not shown or used, because it has no source. The format is in `src/data/india.ts`. Facts come only from FSSAI's own documents (names, food groups that list the additive, mandatory label wording) and from the packs in `label-test/answers` (jobs, foods). The `about` line (what it is, what it is made from) comes from FSSAI's Chapter 3, the EU specifications or FAO, with the source's exact words kept as `evidence` in the notes file. `madeFrom` is `null` when the source does not say: never fill it from general knowledge. It has no health claims and no halal field until there are sources.

- Do not edit the JSON. Change `scripts/india-additives-notes.json` (hand-copied wording, names and `about` lines) or the pack answers, then run `python3 -I scripts/build-india-additives.py <Appendix A pdf>`. It needs `pdftotext` and the exact PDF version named in the notes file.
- FSSAI's site often returns 502 to `curl`; the web-fetch tool has worked for files under 10 MB.
- "Listed by FSSAI" is not a health verdict, and the tables carry limits and conditions that we do not store. Absence from the data does not mean an additive is banned.

### Review marks (`src/data/reviews.ts`)

An additive `about` line or a word explanation counts as checked only when `reviews.ts` holds its exact text, entered by a person who compared it with the source. Every other one is shown with `UNCHECKED`. Never add an entry on a person's behalf: only they can say they checked it. Changing a checked text makes `reviews.test.ts` fail until it is checked again.

### Ingredient words (`src/data/words.ts`)

Plain explanations of words such as maida, palmolein and "nature identical", with `findWords(text)` to locate them by offset. Each has an official definition, with the source's exact words in `evidence`: FSSAI first, then EU or US law where FSSAI has no definition. Say what a thing is, never whether it is good or bad. Each `pattern` must have no capturing groups, because `findWords` tells words apart by group number.

## Constraints

- **Privacy:** photos and label text never leave the device, and photos are never stored. The OCR models and engine are self-hosted: `ppu-paddle-ocr` would otherwise fetch them from Hugging Face and jsDelivr, so always pass it our own addresses (`ocr/paddle.worker.ts`). The only third-party runtime request is the Open Food Facts lookup, which sends just the barcode.
- **Untrusted input:** OCR and product text is rendered as React elements, never as HTML strings. Stored profile data goes through `parseProfile`, which must be extended when `Profile` gains a field.
- **Wording:** the app gives information, not medical or religious advice. Flags state only facts held in the dataset; avoid terms like "safe" or "dangerous", and never imply a product is safe for an allergy.
- `Profile` holds only the avoid list and allergens. Halal, vegetarian and vegan settings were removed because the dataset has no source for them; `parseProfile` drops them from older saved profiles.

## Gotchas

- Vitest only picks up `*.test.ts` (not `.tsx`) under `src/` and `label-test/` and runs in the `node` environment, so there are no component tests.
- A label photo and a nutrition photo use the same guide frame. `GUIDE` in `ScanPage.tsx` must match the `.guide` percentages in `styles.css`; it decides which part of the video is sent to OCR.
- `ocr/photo.ts` warns about blur and glare before a photo is read. It never blocks: the person can use the photo anyway. Its limits come from the test in `label-test/README.md`, so measure again before changing them.
- The OCR engine is excluded from the PWA precache and cached on first use (`vite.config.ts`). The worker is a module-level singleton that shuts down after 2 minutes idle. A photo with too little found is read again turned (`ocr/quality.ts`).
- `web/test-fixtures/` has a synthetic label and barcode for manual testing through the Scan screen's gallery button; its README lists the expected results.

## Background docs

`docs/research/` holds notes on the old repos and the rebuild plan. They are background, not a spec: the plan recommends Expo and a `packages/core` layout, but the project was built as the PWA in `web/`. `web-stack-check.md` lists what has not been tested (real phones, real label photos, live barcode scanning).
