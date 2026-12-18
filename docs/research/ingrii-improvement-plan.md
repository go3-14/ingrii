# Ingrii: cleanup, mobile path, data sources and feature roadmap

Date: 2026-12-17. Builds on [`ingrii-github-overview.md`](./ingrii-github-overview.md).

**How to read this document**
- **Fact** means the statement is backed by a cited source: a URL, or a repo `path:line` at a named commit.
- **Recommendation** is my engineering opinion.
- **Not verified** means I could not confirm the statement against a primary source.

**Repo commits examined:**
- `Notedpsyche/Ingrii-website`: `main` = `e4fbca1`, `debugging` = `3a87d03`.
- `Avannizz/Ingrii`: `main` = `a21ac17`.

**Method and limits:**
- The repos were read from clones in the scratchpad. No repo code was run, installed or built.
- The dataset was analysed as JSON (`backend/output.json` on `main`) with my own Python script.
- The matcher prototype in section 5 is my own code. I tested it with Node 24 against the dataset.
- EUR-Lex blocks automated fetches (AWS WAF challenge), so EU regulations were read from the EU Publications Office's machine endpoint (`publications.europa.eu/resource/celex/<CELEX>`), which serves the same Official Journal text.

---

## 1. Executive summary

1. **Clean up before designing.** The default branch (`main`) does not compile because of merge-conflict markers. The most complete code is on `debugging`, and three copies of the dataset have drifted apart. Make `debugging` the base, port the two useful pieces from `main` (recent searches and, optionally, the chat endpoint), then delete the dead branches.
2. **Fix two correctness and security bugs first.**
   - **Matching:** `includes()` substring matching produces false positives. There are 83 prefix pairs among the dataset codes, such as E100/E1000.
   - **XSS:** OCR text is injected as HTML.

   Both are small, testable fixes, and a tested matcher prototype is in section 5.
3. **Recommended mobile path: Expo (React Native) with a development build, on-device OCR via Google ML Kit (Android) and Apple Vision or ML Kit (iOS), barcode scanning via `expo-camera`, and the additive dataset bundled in the app.**
   - With this setup the core app works **offline, needs no backend, and never uploads user photos**.
   - A backend is only needed later, for an LLM explainer (to keep the API key off the device) or for crowd-sourced corrections.
   - `tesseract.js` is the wrong tool on mobile. Its README names only browser and Node.js as environments.
4. **The dataset is the product, and right now it is not trustworthy enough to ship.**
   - It has 26 duplicated codes, and none of the duplicate pairs agree with each other.
   - `risk_factor` is null in 63% of records and `countries_banned` in 70%.
   - No field says where a value came from.
   - It mixes EU E-numbers with INS-only numbers.

   Rebuild it from authoritative sources (EU Union list, Codex INS, EFSA opinions, FSSAI for India) with a **provenance field on every claim**. Consider Open Food Facts' additives taxonomy as a base. It is ODbL-licensed, so share-alike obligations apply.
5. **"Halal: yes/no" from one source is misleading.** Rulings differ by certifier. For example, MUI Indonesia rules carmine (E120) halal, while NU East Java's Bahtsul Masail body says it does not meet halal criteria. Model halal as a per-authority, source-cited, often "depends on source" status.
6. **Frame the app as information, not health advice.** Apple App Store guideline 1.4.1 applies extra scrutiny to apps that "could provide inaccurate data" in a health context.

---

## 2. Cleanup checklist (prioritized)

P0 = blocks everything, P1 = do before any new feature, P2 = do during the rewrite.

### P0: get one working baseline

- [ ] **P0.1 Pick the base branch.**
  - Fact: `main:frontend/src/pages/Home.js` contains unresolved conflict markers at lines 57 (`<<<<<<< HEAD`), 75 (`=======`) and 78 (`>>>>>>> bff960f (added chatbot)`). It also references an un-imported `uploadIcon` at line 70.
  - Fact: `debugging` (`3a87d03`) has the styled UI, sharp preprocessing (`backend/server.js:43-50`), `/search` (`:81-90`) and static serving (`:93-101`).
  - Recommendation:
    1. Create a branch `cleanup/baseline` from `debugging`.
    2. Port `main`'s recent-searches logic (`main:frontend/src/pages/Home.js:31,40`, which use `localStorage.recentSearches`) and `recent.js`.
    3. Port the Gemini `/chat` route only if you decide to keep the LLM (see section 6).
    4. Merge into `main` through a PR.
    5. Delete `web-app-styling`, which only adds two PNGs (overview section 1.8), and `debugging`.
- [ ] **P0.2 Choose one Express major version.**
  - Fact: `main` uses express ^5.1.0 and `debugging` uses ^4.21.2 (overview section 1.4).
  - Fact: in Express 5, the catch-all `app.get("*")` at `debugging:backend/server.js:99` must become `app.get("/{*splat}")`. Source: Express 5 migration guide, which says "The wildcard `*` must have a name… use `/*splat`" ([expressjs.com source](https://github.com/expressjs/expressjs.com/blob/gh-pages/src/content/pages/en/guide/migrating-5.mdx), lines 382-399).
  - Recommendation: use Express 5 (the current release is v5.3.0, 2026-10-09, from `gh api repos/expressjs/express/releases/latest`) and fix the wildcard.
- [ ] **P0.3 Decide which repo is canonical.** Make `Notedpsyche/Ingrii-website` canonical, or create a fresh `Ingrii` monorepo (see section 7). Add a README note to `Avannizz/Ingrii` and `Avannizz/Ingrii_website` pointing at it. Archiving them is their owner's call.

### P1: correctness, security, privacy

- [ ] **P1.1 Fix the matching** (details and tested code in section 5).
  - Fact: `debugging:backend/server.js:60-62` and `:85-87` use `text.toLowerCase().includes(item.e_code.toLowerCase())`. `Avannizz/Ingrii:app/camera.tsx:58` does the same.
  - Fact (my measurement): among the 561 case-insensitively unique codes there are **83 prefix pairs** (E100/E1000, E110/E1100…E1105, E101/E101a…). Any text containing "E1000" therefore also "matches" E100.
- [ ] **P1.2 Fix the XSS.**
  - Fact: `debugging:frontend/src/pages/Result.js:30-45` builds an HTML string from `result.extracted` (raw OCR text) and renders it with `dangerouslySetInnerHTML` at `:167`. Any `<` or `>` in OCR output is parsed as HTML.
  - Two more bugs in the same function:
    - (a) The regex is built from unescaped data (`new RegExp(\`(${code})\`)`, line 40).
    - (b) After E1000 is wrapped, the shorter code E100 matches again *inside* the inserted span. That produces nested spans.
  - Recommendation: don't build HTML at all. Split the text into segments using the match offsets returned by the new matcher, and render `<mark>` elements as React nodes. React escapes text children by default.
- [ ] **P1.3 Stop leaking or keeping user photos on the server.**
  - Fact: `debugging:backend/server.js:71-72` deletes the files only on the success path. If sharp or Tesseract throws, the catch block (`:74-77`) leaves both the upload and the `_resized.png` in `backend/uploads/`.
  - Fact: `:54` logs OCR progress and `:57` logs the full extracted text.
  - Fact: there is no `fileFilter` on multer (`:28-31`), so any file type is accepted up to 5 MB.
  - Fact: `cors()` with no options (`:14`) allows every origin.
  - Recommendation:
    - Use `try { … } finally { await fs.promises.rm(path, { force: true }) }`.
    - Or use `multer.memoryStorage()` and pass the buffer to sharp, so nothing ever touches the disk.
    - Accept only `image/jpeg|png|webp`.
    - Remove the text logging.
    - Restrict CORS to your own origin.

    The mobile plan in section 3 removes the upload path entirely.
- [ ] **P1.4 Remove committed junk from the working tree** (a normal commit, no history rewrite).
  - Fact, files tracked on `debugging`: `Headers` (pasted `git log` output), `backend/uploads/1756274782194.jpg` and its `_resized.png` (added in `796254f`), and `backend/eng.traineddata` (5.2 MB).
  - Fact, files tracked in `Avannizz/Ingrii`: `.idea/*`, `.vscode/settings.json`, `backend/__pycache__/main.cpython-312.pyc`, `backend/uploads/photo.jpg` (8.3 MB), `backend/project/image.png` and `somehting.png`, and `backend/main.py` (which contains TSX, not Python).
  - Recommendation:
    - `git rm` these files.
    - Add `uploads/`, `*.traineddata`, `.idea/`, `__pycache__/` and `.DS_Store` to `.gitignore`.
    - The root `.gitignore` already ignores `.env` and `.env.*` (`main:.gitignore:69-70`).
- [ ] **P1.5 (USER DECISION) Rewrite history to purge the photos?**
  - Facts, from [GitHub Docs: Removing sensitive data](https://github.com/github/docs/blob/main/content/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository.md):
    - The recommended tool is `git-filter-repo --sensitive-data-removal --invert-paths --path <file>` (version ≥ 2.47, line 70-95).
    - Rewriting history means a "high risk of recontamination" from old clones (line 30). Signatures are lost (line 36).
    - Data stays reachable "in any clones or forks" and "via their commit hashes in cached views" (lines 52-53). Removing it from GitHub's cache needs GitHub Support, which "won't remove non-sensitive data" (line 60).
  - Fact: the same photo is also in `Avannizz/Ingrii_website` (a public copy of `debugging`, overview section 3), so rewriting your repo alone does **not** make it unreachable.
  - Recommendation: if the photos show only product labels, a normal `git rm` is enough and a rewrite is not worth the coordination cost. If any photo shows a person, location or other personal data, rewrite both repos and ask Avannizz to do the same. **This is your decision; I did not open the images.**
- [ ] **P1.6 Secrets handling for the Gemini key.**
  - Fact: no `.env` file and no `AIza…`-style key appears anywhere in the history of any of the three repos (`git log --all -p | grep -c AIza` returned 0 for each). The key is read from `process.env.GEMINI_API_KEY` (`main:backend/server.js:19`, `main:backend/gemini.js:12`).
  - Facts about the current Gemini setup:
    - `main` sends the whole dataset in every prompt (`main:backend/server.js:64`) to model `gemini-1.5-flash` (`:59`). `gemini.js:47` targets `gemini-pro` on `v1`, and `gemini.js` is never imported.
    - Neither model name appears on the current [Gemini models page](https://ai.google.dev/gemini-api/docs/models) (fetched 2026-12-17).
    - The SDK in use, `@google/generative-ai`, is archived. Its README says "This SDK is now deprecated, use the new unified Google GenAI SDK" (`@google/genai`, latest 3.11.0) ([repo](https://github.com/google-gemini/generative-ai-js)).
  - Fact: Google's key guidance says: "Never check API keys into source control" and "Do not hardcode API keys directly in web or mobile apps… To secure client-side apps, run a backend proxy server" ([Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key)).
  - Recommendation:
    - Add a committed `backend/.env.example` with `GEMINI_API_KEY=`.
    - Validate at startup that the key exists, and fail clearly if it does not.
    - Delete `gemini.js`.
    - If the LLM stays, migrate to `@google/genai` and a current model, and send only the matched records, not the whole dataset.
- [ ] **P1.7 Remove hardcoded hosts.**
  - Fact: `debugging:frontend/src/pages/Home.js:51,78` hardcode `http://localhost:5000`. `Avannizz/Ingrii:app/upload.tsx:27` hardcodes `http://172.16.98.90:8000`.
  - Recommendation: in the web app, use relative URLs (`/upload`), because Express serves the build. In the mobile app, use `EXPO_PUBLIC_API_URL`, if a backend exists at all.

### P1: dataset cleanup (measured on `main:backend/output.json`, 588 records)

| Issue | Measurement (fact) | Fix (recommendation) |
|---|---|---|
| Three copies drifted | `data.js` and `output.json` have identical code order. `Avannizz/Ingrii:backend/additives.json` differs in 11 field values (e.g. id 149 `countries_banned`: `'No global ban'` vs `null`) | Keep one canonical `data/additives.json`. Generate anything else from it |
| Duplicate codes | 26 codes appear twice (E161D–E161J, E162–E166, E170–E175, E180–E182). **0 of the 26 pairs are identical.** For example, E171 has two different risk texts | Merge each pair by hand, keeping the version with a source |
| Duplicate IDs | IDs 108-143 are reused. 562 unique IDs for 588 rows, max id 595 | Use the normalized code as the primary key and drop `id` |
| Case-variant duplicate | `E407a` and `E407A` both exist | Normalize to the EU/Codex style (lower-case letter, e.g. `E407a`) |
| Inconsistent code case | 9 codes use lower-case suffixes (E150a…), 49 use upper-case (E160A…) | Same as above |
| Missing values | `risk_factor` null 369/588 (63%). `countries_banned` null 412/588 (70%) | Explicit `unknown` plus a source, never a silent null |
| Halal labels | `Doubtful` 391, `Halal` 196, `not halal` 1 (E631) | Enum plus per-authority model (section 4.2) |
| `e_type` chaos | ~95 distinct strings for ~25 real classes: `Colours`/`Colour`/`Color`/`Coloring`/`Coulours`, colour *names* used as types (`Brown`, `Yellow`, `Purple`), 19 values with stray whitespace | Map to the EU functional-class list (Reg. 1169/2011 Annex VII Part C) or the Codex INS classes |
| `countries_banned` is free text | e.g. `'Permitted widely'`, `'Restricted in EU'`, `'Warning label in EU; historically banned in Norway/Austria'` | Structured per-jurisdiction status with a legal citation (section 4.3) |
| Unsourced claims | E621 risk text says "almost 50 countries has banned the use of it in baby food", with no source | Every claim gets a source or is removed |
| Mixed numbering | ~240 dataset codes are not in the original EU Union list (Reg. 1129/2011 Part B; my extraction, before later amendments), e.g. E103, E121, E128, E216, E264 | Store `ins` and `eu_e_number` separately. "E" + number is only correct for EU-authorized additives |

### P2: docs and tests

- [ ] **README.md.** Fact: it is currently one line (overview section 1.2). Add: what Ingrii does; the disclaimer (section 6); the architecture; how to run it; the data sources and license; the env vars; and contributors.
- [ ] **Tests, linting and CI.** Section 6. Do the matcher tests and the dataset-validation test first.
- [ ] **Frontend build tool.** Fact: the web app uses Create React App, which React deprecated on 2025-02-14 ("we're deprecating Create React App for new apps… migrate to a framework, or… Vite" ([react.dev](https://react.dev/blog/2025/02/14/sunsetting-create-react-app))). Recommendation: migrate the web app to Vite only if you keep the web app. If mobile becomes primary, freeze the web app.
- [ ] **CLAUDE.md.** There is no project CLAUDE.md. Propose one once the structure is settled.

---

## 3. Mobile app recommendation

### 3.1 Facts about the current options (as of 2026-12-17)

**Versions and dates** (npm registry `time` field and the Expo docs):

| Package | Latest | Date |
|---|---|---|
| `expo` | 58.1.3 | SDK 58.0.0 released 2026-09-29 |
| `expo-camera` | 58.0.15 | 2026-12-12 |
| `react-native-vision-camera` | 5.2.5 | v5.0.0 released 2026-04-16 |
| `tesseract.js` | 7.0.0 | 2025-12-15 |
| `@infinitered/react-native-mlkit-text-recognition` | 5.0.1 | 2025-11-25 |
| `@react-native-ml-kit/text-recognition` | 2.0.0 | 2025-09-01 |

- **Expo SDK 58** targets React Native 0.88 and React 19.3.0, and needs Node ≥ 22.13 ([Expo versions](https://docs.expo.dev/versions/latest/)). The existing mobile skeleton is on SDK 53 and RN 0.79.5 (`Avannizz/Ingrii:package.json`), so it is five SDKs behind.

**Expo Go vs development builds:**
- Expo Go is "a playground app, so it's limited and not useful for building production-grade projects". Development builds "Support custom native modules. Intended for production projects" ([Expo Go](https://docs.expo.dev/workflow/expo-go/)).
- A development build is "your own version of Expo Go where you are free to use any native libraries" ([Dev builds](https://docs.expo.dev/develop/development-builds/introduction/)).

**`expo-camera`:**
- "Included in Expo Go". The component is `CameraView`.
- It has built-in barcode scanning (`ean13`, `ean8`, `upc_a`, `upc_e`, `qr`, `code128`… via `barcodeScannerSettings`/`onBarcodeScanned`) and `takePictureAsync`.
- It has **no text recognition** ([expo-camera docs](https://docs.expo.dev/versions/latest/sdk/camera/)).
- The old skeleton imports `{ Camera, CameraType }` (`Avannizz/Ingrii:app/camera.tsx:4`). The current docs describe `CameraView`, so that code needs rewriting. Whether the old export still exists is not verified.

**Google ML Kit Text Recognition v2:**
- It recognizes Latin, Chinese, Devanagari, Japanese and Korean scripts.
- It returns blocks, lines, elements and symbols with bounding boxes and confidence ([overview](https://developers.google.com/ml-kit/vision/text-recognition/v2)).
- "ML Kit's processing happens on-device… It also works while offline" ([ML Kit](https://developers.google.com/ml-kit)).
- Android details ([Android guide](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)):
  - It needs API 23+.
  - The bundled model adds about 4 MB per script per architecture. The unbundled model (via Play Services) adds about 260 KB but downloads on first use.
  - Characters should be at least 16×16 px.

**Apple Vision:**
- `VNRecognizeTextRequest` is available from iOS 13.0. The newer Swift `RecognizeTextRequest` is available from iOS 18.0 (Apple doc JSON for [VNRecognizeTextRequest](https://developer.apple.com/documentation/vision/vnrecognizetextrequest) and [RecognizeTextRequest](https://developer.apple.com/documentation/vision/recognizetextrequest)).
- Not verified: the details of its language list and whether it runs fully on-device. Apple's page body did not render for me. That it is on-device is widely documented but I did not confirm it from the page.

**React Native wrappers for ML Kit** (all third-party, not Google):
- Infinite Red's `react-native-mlkit` is a set of Expo modules. Its README requires a **development build** (`npx expo prebuild` / `expo run:ios`) and says "MLKit is not supported in the iOS simulator" ([repo README](https://github.com/infinitered/react-native-mlkit)). Its compatibility table lists Expo SDK up to **^56 → ^6.0.0**, but npm's latest is 5.0.1. **SDK 58 support is not verified.**
- `@react-native-ml-kit/text-recognition` was last pushed 2025-09-06 ([repo](https://github.com/a7medev/react-native-ml-kit)).

**VisionCamera v5:**
- It renamed "Frame Processors" to Frame Output (`useFrameOutput`). It needs `react-native-vision-camera-worklets` and `react-native-worklets` ([docs](https://visioncamera.margelo.com/docs/guides/frame-processors)).
- On Expo it requires `npx expo prebuild` plus a native build ([docs](https://visioncamera.margelo.com/docs)), so it does not run in Expo Go.
- Not verified: an official OCR plugin for v5. The ones I found are community plugins for older versions.

**`tesseract.js`:** the README names only browser and Node.js as environments ([repo](https://github.com/naptha/tesseract.js)). React Native support is **not claimed**.
- Assessment: it depends on WebAssembly and Web Workers, which a React Native runtime does not provide the same way a browser does. Not verified by running it.
- That makes `Avannizz/Ingrii:app/camera.tsx:6,49` a dead end. Also, its import `./additives.json` (`:7`) does not exist.

### 3.2 Options compared (recommendation)

| Option | Reuses | OCR | Effort for you | Verdict |
|---|---|---|---|---|
| **A. Expo + dev build + ML Kit/Vision on-device** | JS/React skills, the existing Expo skeleton | Native, fast, offline, private | Medium: learn EAS/dev builds. iOS builds from Linux need EAS cloud build and an Apple account (not verified for the current free tier) | **Recommended** |
| B. Expo Go only + server OCR (keep the Node/Tesseract backend) | Existing backend | Server-side Tesseract | Low to start | OK as a **2-week stopgap** only. It needs hosting, uploads photos (privacy) and does not work offline |
| C. PWA (keep the web app, add a manifest) | Everything | Server or `tesseract.js` in the browser | Lowest | Good fallback if mobile is a "maybe". Camera UX and offline OCR are weaker |
| D. Flutter / native Kotlin + Swift | Nothing (new languages) | Native | High | Not justified for this team |

**Recommendation:**
- **Option A.** Start a fresh Expo project on the latest SDK that your chosen ML Kit wrapper supports. If Infinite Red's table still stops at SDK 56 when you start, either pin SDK 56 or use a wrapper that supports 58. Check the wrapper's table and issues before picking the SDK.
- Don't upgrade the old skeleton. Copy only the tab layout idea and assets.
- Use `expo-camera` for preview, capture and barcodes, and an ML Kit wrapper for OCR on the captured photo.
- **Don't do live per-frame OCR in the MVP.** Photo then OCR is simpler and avoids worklets entirely.
- Keep developing in a dev build from day one. Expo Go cannot load the OCR module.

### 3.3 Offline use and whether you still need a backend

- **Bundle the dataset (recommendation).** The current dataset JSON is about 400 KB (overview section 1.4), which is small enough to `import` directly into the JS bundle. Lookups are a `Map` keyed by normalized code, with no database needed. If the dataset grows, or you add per-product caching, move to `expo-sqlite` (latest 58.0.19).
- **The backend becomes optional.** OCR, matching and the dataset are all on-device, and barcode lookups go directly to Open Food Facts. You only need a small server for:
  - (a) an LLM explainer, because the key must not ship in the app (Google docs, P1.6);
  - (b) collecting "report wrong data" submissions (a GitHub issue form or a Google Form is enough at first);
  - (c) pushing dataset updates without an app release. Expo Updates, or fetching a versioned JSON from GitHub Pages, can also do this.

---

## 4. Data sources and schema

### 4.1 Authoritative sources (facts)

| Source | What it gives | Access / license |
|---|---|---|
| **EU Reg. (EC) No 1333/2008** + Annex II (Union list, established by Reg. (EU) No 1129/2011) | Which additives are authorized in the EU, under which E-number, in which food categories. Art. 32 requires EFSA re-evaluation of additives permitted before 20 Jan 2009. Annex V requires the warning "may have an adverse effect on activity and attention in children" for E110, E104, E122, E129, E102, E124 ([1333/2008 text](http://publications.europa.eu/resource/celex/32008R1333)) | EU legal text. Only the EUR-Lex version is authentic |
| **EU food additives database** | Searchable Union list and conditions of use, "based on the Union list… Annex II" ([info page](https://food.ec.europa.eu/food-safety/food-improvement-agents/additives/database_en), [search](https://ec.europa.eu/food/food-feed-portal/screen/food-additives/search)) | Bulk export or API **not verified** |
| **Reg. (EU) 2022/63** (E171) | Authorization of titanium dioxide removed: "titanium dioxide (E 171) may no longer be used in foods". Transition: foods made under the old rules could be placed on the market until 7 Aug 2022, then sold until their use-by date (Art. 2). Based on EFSA's 2021 opinion that it "can no longer be considered safe" because a genotoxicity concern could not be ruled out ([text](http://publications.europa.eu/resource/celex/32022R0063)) | Example of a citable "banned in" fact |
| **EFSA opinions** | Re-evaluations under Reg. (EU) 257/2010 (colours by 2015, other additives by 2018, sweeteners by 2020, Art. 3 of [257/2010](http://publications.europa.eu/resource/celex/32010R0257)). E171: "Safety assessment of titanium dioxide (E171) as a food additive", EFSA Journal, May 2021, doi:10.2903/j.efsa.2021.6585 (Crossref metadata) | Citable per additive via DOI |
| **Codex Alimentarius: INS (CXG 36-1989) and GSFA** | The international numbering, which is where Indian "INS 330" comes from, plus Codex food-category use levels. GSFA Online is at fao.org/gsfaonline | The GSFA site returned 403 to my fetch. The current CXG 36 text was **not verified** from fao.org (only third-party copies were found) |
| **FSSAI (India)** | Labelling and Display Regs 2020, Reg. 5(5): "Functional classes for food additives shall be declared together with the specific name(s) or recognized International Numbering System (INS)". Reg. 5(14): 8 allergen groups to declare ([FSSAI compendium](https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Labelling_Display_04_01_2022.pdf), text lines 554-558, 692-735). The Food Products Standards & Food Additives Regs 2011 list which additives are permitted | Gov't PDFs. Highly relevant if your users are in India |
| **US FDA** | "Substances Added to Food" inventory (~4,000 substances; FDA notes it is a partial list and that inclusion of third-party info "does not indicate an FDA approval") ([page](https://www.fda.gov/food/food-additives-petitions/substances-added-food-formerly-eafus)). FD&C Red No. 3 (E127): authorization revoked 15 Jan 2025 under the Delaney Clause. Compliance dates 15 Jan 2027 (food) and 18 Jan 2028 (ingested drugs) ([FDA update](https://fda.gov/food/hfp-constituent-updates/fda-revoke-authorization-use-red-no-3-food-and-ingested-drugs), [Federal Register 2025-00830](https://govinfo.gov/content/pkg/FR-2025-01-16/pdf/2025-00830.pdf)). A 2026 Federal Register document about a petition and a stay exists; its effect on these dates is **not verified** | US uses names/FD&C numbers, not E-numbers |
| **Open Food Facts (OFF)** | (1) Product API by barcode: v3 is current, v2 is deprecated. Read limit 15 req/min/IP for product reads, 10/min for search. A custom User-Agent `AppName/Version (email)` is required ([API docs](https://openfoodfacts.github.io/openfoodfacts-server/api/)). (2) Additives taxonomy [`taxonomies/additives.txt`](https://github.com/openfoodfacts/openfoodfacts-server/blob/main/taxonomies/additives.txt) (last commit `4036a88`, 2026-12-11): 729 entries with `e_number`, multilingual names (including `hi:`, `ta:`, `ml:`), `vegan`/`vegetarian` (yes/no/**maybe**), `efsa_evaluation_url`/`_date` on 207 entries, `additives_classes`. It has **no halal property** (my grep found 1 incidental mention) | Database ODbL 1.0. Contents DbCL. Images CC BY-SA. "must not be used for medical purposes", accuracy not guaranteed ([terms](https://world.openfoodfacts.org/terms-of-use)) |

**ODbL implications** (facts from [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)):
- If you build your dataset *from* the OFF taxonomy, it is a **Derivative Database**. If you "Publicly Use" it, for example by shipping it inside an app, it must be under ODbL (§4.4).
- You must offer the whole derivative database, or a diff, in machine-readable form, free over the internet (§4.6).
- Screens that *display* results are "Produced Works". They only need a notice saying the content comes from OFF under ODbL (§4.3).
- Recommendation: this is compatible with an open project. Publish `data/additives.json` in the public repo under ODbL, keep the app code under Apache-2.0, and add an "Data © Open Food Facts contributors, ODbL" line in an About screen. If you want a non-ODbL dataset, build it only from the regulations and EFSA (public legal texts and opinions). That is more work.

### 4.2 Halal status: what exists and why yes/no is misleading

**Facts:**
- Halal standards are published by national and intergovernmental bodies, for example OIC/SMIIC 1:2019 "General Requirements for Halal Food" ([SMIIC](https://smiic.org/en/content/573)). Malaysia (MS 1500) and the GCC (GSO 2055-1) have their own. I did not retrieve their clause text; they are paid standards. **None of them publishes a free, machine-readable per-E-number list that I could find.**
- Rulings differ between authorities. **MUI Fatwa No. 33/2011** says "food and drink colorings derived from Cochineal [E120] are halal as long as they are beneficial and not harmful". The East Java NU Bahtsul Masail institute called carmine "unclean and disgusting", and MUI attributes the difference to how each body framed the question ([halalmui.org](https://halalmui.org/en/mui-cochineal-fatwa-decision-taken-from-the-opinions-of-many-experts/)). A 2015 Brunei Mufti fatwa declaring it haram is reported in secondary sources; **not verified** against the primary text.
- The current dataset marks E120 `Halal` (`output.json`, E120 record) with no source, so it silently takes one side.
- Many additives are halal or not depending on the **source material**, not the E-number. OFF models the vegan equivalent with `maybe` (E471: `vegan:en: maybe`), which corresponds to the dataset's `Doubtful`.

**Recommendation:**
- Store halal as a list of `{authority, status, condition, source_url, date}` entries. Status is one of `halal | haram | mushbooh (doubtful) | source-dependent`.
- Show the user something like: "Depends on source (animal or plant). MUI: halal. [other body]: …".
- Let users pick their preferred authority in their profile.
- Treat a **halal certification logo on the pack** (which OFF captures in `labels_tags`, see section 5.3) as stronger evidence than any E-number rule. Say so in the UI.

### 4.3 "Risk factor" and "banned in"

**Assessment and recommendation:**
- **Banned in** can be sourced, but only as **per-jurisdiction authorization status** with a legal citation. Examples: EU Union list membership; E171 removed by Reg. 2022/63; E128 absent from the EU list; US Red No. 3 revoked; the FSSAI permitted list.
  - Replace the free text with `{jurisdiction, status: authorized|not_authorized|restricted|warning_label, legal_ref, effective_date}`.
  - Wording matters. "Not authorized in the EU" is accurate. "Banned in 50 countries" usually cannot be sourced.
- **Risk factor** should not be a single score. EFSA gives citable facts: the ADI (acceptable daily intake), whether exposure exceeds the ADI, and the opinion DOI and date. OFF already stores `efsa_evaluation_adi`, `efsa_evaluation_overexposure_risk` and `efsa_evaluation_url` for 40-207 entries (counts from my grep of the taxonomy).
  - Show "EFSA re-evaluated in 2015: ADI 5 mg/kg bw/day [link]". Don't show "risk: medium".
  - Mandatory label warnings, such as the EU Annex V colours warning and the aspartame/phenylalanine warning in Reg. 1169/2011 Annex III, are citable and useful.

### 4.4 Proposed schema (recommendation)

```jsonc
// data/additives.json — one object per additive; key = canonical code
{
  "code": "E120",                 // canonical, lower-case suffix letter: E150a, E160a
  "ins": "120",                   // Codex INS; null if none
  "eu_e_number": "E 120",         // null if not on the EU Union list
  "names": { "en": ["Cochineal", "Carminic acid", "Carmines"], "hi": ["..."] },
  "functional_classes": ["colour"],               // controlled vocabulary
  "origin": "animal",                             // plant|animal|synthetic|mineral|microbial|varies
  "diet": {
    "vegan": "no", "vegetarian": "no",            // yes|no|maybe
    "halal": [
      { "authority": "MUI (Indonesia)", "status": "halal",
        "condition": "if beneficial and not harmful",
        "source": "https://halalmui.org/en/mui-cochineal-fatwa-decision-taken-from-the-opinions-of-many-experts/",
        "retrieved": "2026-12-17" }
    ]
  },
  "regulatory": [
    { "jurisdiction": "EU", "status": "authorized", "legal_ref": "Reg. (EC) 1333/2008 Annex II", "source": "...", "as_of": "2026-12-17" },
    { "jurisdiction": "IN", "status": "authorized", "legal_ref": "FSS (FPS&FA) Regs 2011", "source": "...", "as_of": "..." }
  ],
  "evaluations": [
    { "body": "EFSA", "date": "2015-11-18", "adi_mg_per_kg_bw": null,
      "summary": "Re-evaluation of cochineal, carminic acid, carmines",
      "source": "https://doi.org/10.2903/j.efsa.2015.4288" }
  ],
  "label_warnings": [],
  "allergen_note": "Can cause allergic reactions in sensitive people",  // only if sourced
  "sources": ["off-taxonomy@4036a88"],
  "updated": "2026-12-17"
}
```

Rules to enforce in a validation test:
- `code` is unique.
- Every enum is valid.
- Every `halal`, `regulatory` and `evaluations` entry has a `source` URL.
- No null without an explicit `"unknown"`.

The EFSA E120 entry above uses the date and DOI from the OFF taxonomy; I did not open the DOI.

---

## 5. Matching and OCR improvements

### 5.1 How codes appear on labels (facts)

- **EU:** additives are declared as "the name of that category, followed by their specific name or, if appropriate, E number" (Reg. 1169/2011 Annex VII Part C, [text](http://publications.europa.eu/resource/celex/32011R1169)). Many labels show **only names**. For example, OFF's Nutella record reads "emulsifiers: lecithins (SOYA)" and OFF resolves it to `en:e322` (live API call, 2026-12-17). An E-number-only matcher misses this.
- **Official EU notation** has a space and a lower-case suffix: `E 160a`, `E 304(i)`, `E 460(ii)` (Reg. 1129/2011 Annex II, [text](http://publications.europa.eu/resource/celex/32011R1129)).
- **India:** class name plus specific name *or INS* (FSSAI 2020 Reg. 5(5)). Assessment, not verified against a corpus: Indian labels often print "Acidity regulator (330)" or "INS 330", with no "E".

### 5.2 Matcher design (recommendation)

Pipeline: OCR text → normalize → candidates → **validate against known codes** → name matching → results with positions.

1. **Normalize.** Apply Unicode NFKC and uppercase. Treat `-`, `‐`, `–`, `.` and spaces between the prefix and the number as optional.
2. **Code regex** (tested, see below):
   `(?<![A-Z0-9])(?:E|INS)\s*[-.\u2010-\u2015]?\s*([0-9OQDILSBZ|]{3,4})(?:\s?([A-H])(?![A-Z]))?(?:\s*\(\s*(I{1,3}|IV|V|VI)\s*\))?(?![0-9])`
   - The lookbehind and lookahead give word boundaries, so E100 does not match inside E1000.
   - The suffix letter must not be followed by another letter, so "E100 and" does not become "E100A". My first version had exactly this bug, and a test caught it.
   - Roman-numeral sub-codes `(ii)` are captured.
3. **OCR confusions.** Only inside the numeric part, map `O/Q/D→0`, `I/L/|→1`, `S→5`, `B→8`, `Z→2`. Require **at least two real digits**, so words like "ELISS" are never read as codes.
4. **Validate.** Accept a candidate only if the code exists in the dataset. Try `E{num}{letter}` first, then fall back to `E{num}`. This whitelist is what makes the aggressive OCR fixes safe.
5. **Class-context numbers.** Match a functional-class word followed by `( … )`, then read bare 3-4 digit numbers inside the parentheses, e.g. `Emulsifier (322, 471)`. This was tested in the Python prototype.
6. **Name matching.**
   - Build a lookup from all `names` (multilingual, from the OFF taxonomy) to codes.
   - Normalize names: lowercase, strip accents, collapse spaces.
   - Match whole words/phrases with an Aho-Corasick or a simple longest-first scan.
   - Leave fuzzy matching (edit distance ≤ 1 for names of 8 or more characters) for later. It raises false positives.
7. **Return offsets** (`start`, `end`) so the UI can highlight without HTML strings (fixes P1.2).
8. **Use OCR structure.** ML Kit returns lines and blocks with confidence. Optionally find the line starting with "Ingredients" and match only from there to reduce noise.

**Tested prototype** (my code, in the scratchpad at `/tmp/claude-1000/s/738076337663/scratchpad/proto/matcher.mjs` and `matcher.py`; not committed). The Node 24 run against the real dataset passed 9 of 9 cases:

| Input | Output |
|---|---|
| `Contains E100 and E1000` | E100, E1000 |
| `acid (E 330), E-330` | E330 (deduplicated) |
| `INS 330` | E330 |
| `colour E150a` | E150A |
| `E160a(ii)` | E160A |
| `E33O citric` | E330 |
| `SE1200X` | nothing |
| `E 9999` | nothing (not a known code) |
| `<script>E102</script>` | E102 |

The Python version additionally matched `Emulsifier (322, 471)` → E322, E471 and `Acidity Regulators (330, 331)` → E330, E331. One trade-off to note: `E1OO`, with two letter-O's, is rejected by the two-real-digit rule.

### 5.3 Barcode path (complementary)

Scan the EAN/UPC with `expo-camera` (works in Expo Go), then call `GET https://world.openfoodfacts.org/api/v3/product/{barcode}.json?fields=product_name,additives_tags,allergens_tags,ingredients_analysis_tags,labels_tags,ingredients_text` with the required User-Agent. A live call returned `additives_tags: ["en:e322"]`, `allergens_tags`, `ingredients_analysis_tags: ["en:palm-oil","en:non-vegan","en:vegetarian"]` and `labels_tags`.

**Recommendation:**
- Use **barcode first, OCR fallback**. Barcode results are instant and use OFF's own parser.
- Show "from Open Food Facts (community data)" plus a link to the product page (required attribution, OFF terms).
- Cache results on the device.
- The OFF rate limit is per user IP, so a mobile app calling directly is fine at 15 req/min.
- OFF coverage of Indian products is **not verified**. Measure it with a few real barcodes before relying on it.

---

## 6. Feature roadmap

All items are recommendations. Effort assumes the Expo plan in section 3.

### MVP (the smallest thing worth putting on a phone)

| # | Feature | Why | Feasibility |
|---|---|---|---|
| 1 | **Photo → on-device OCR → matched additives** | The core value | Medium. ML Kit wrapper plus dev build |
| 2 | **Barcode → OFF lookup** | Faster and more accurate than OCR when the product is in OFF | Low. `expo-camera` plus `fetch` |
| 3 | **Manual search by code *or name*** | OCR fails on curved or blurry labels | Low. Reuses the matcher |
| 4 | **Additive detail screen with sources** | Trust: every claim links to EFSA, EUR-Lex or FSSAI | Low, once the schema exists |
| 5 | **Offline** | Shops have poor signal. The dataset is small | Free with bundled JSON |
| 6 | **Disclaimer and "information, not medical advice" framing** | Liability. Apple 1.4.1: medical apps "that could provide inaccurate data… may be reviewed with greater scrutiny" ([guidelines](https://developer.apple.com/app-store/review/guidelines/)). OFF data "must not be used for medical purposes" | Trivial. Do it in the first build |
| 7 | **No photo storage** | Privacy. Process the image and discard it | Free on-device |

### v1

| # | Feature | Why | Feasibility |
|---|---|---|---|
| 8 | **Dietary profile** (halal with a preferred authority, vegan, vegetarian, "avoid list" of specific additives) plus **personalized warnings** | Turns a lookup tool into a personal assistant | Medium. Local storage only, no accounts |
| 9 | **Allergen detection** | High user value. Allergens are regulated lists: EU 14 (Reg. 1169/2011 Annex II), US 9 (milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans, sesame; [FDA](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies)), India 8 groups (FSSAI Reg. 5(14)) | Medium. From OFF `allergens_tags` (barcode) or keyword matching on OCR text. **Must say "may miss allergens; always read the label"**. False negatives are dangerous |
| 10 | **Scan history** | Requested before (old `recent.js`) | Low. AsyncStorage, or `expo-sqlite` later |
| 11 | **Report wrong data** | The dataset will have errors. Users can help | Low: prefilled GitHub issue / form link. Later: an endpoint |
| 12 | **Multi-language names** (Hindi, Tamil and so on) | Labels and users in India | Medium. Names from the OFF taxonomy. UI i18n via `i18next` or `expo-localization` |
| 13 | **Share result** (text and image card) | Low effort, helps growth | Low. RN `Share` API |

### Later

| # | Feature | Notes |
|---|---|---|
| 14 | **LLM explainer** ("explain this additive simply") | **Risks:** hallucination, and contradicting the cited data. **Mitigation:** send *only* the matched records and instruct the model to answer only from them and cite them. Show it as "AI summary". Never answer health or medical questions. **The key must stay on a server** (Google: "Do not hardcode API keys… in web or mobile apps"). This brings back a backend, hosting cost and abuse protection (rate limits). Re-evaluate later. Not needed for the MVP |
| 15 | Live camera OCR (frame-by-frame highlighting) | VisionCamera v5 frame output plus an ML Kit plugin. Much more complex |
| 16 | Product-level verdicts ("OK for my profile") | Needs very high data quality first |
| 17 | Contribute missing products back to OFF | OFF write API needs auth. Good open-source karma |
| 18 | Remote dataset updates | Versioned JSON plus checksum, fetched on launch |

**Liability notes (recommendation):**
- Avoid words like "safe", "dangerous", "toxic" and "causes cancer".
- Use attributed facts instead: "EFSA concluded… (2021)", "Not authorized in the EU since 2022".
- Never show a green "safe for you" state for allergens.
- Put a first-launch disclaimer in the app and repeat it on the detail screen.

---

## 7. Engineering practices

### 7.1 Suggested structure (recommendation)

One repo, new history or the cleaned `Ingrii-website`:

```
ingrii/
  data/
    additives.json            # canonical dataset (ODbL if OFF-derived)
    schema.json               # JSON Schema for validation
    scripts/                  # Python (uv) scripts: import OFF taxonomy, merge, validate
  packages/core/              # plain TS: normalize, extractCodes, matchNames, profile rules
    src/  test/
  apps/mobile/                # Expo app (imports core + data)
  apps/web/                   # optional: existing web app, later
  .github/workflows/ci.yml
  README.md  LICENSE  DATA_LICENSE
```

- **Assessment:** putting the matcher in `packages/core` with no React and no native code makes it the most testable and most reused piece. The web app, the mobile app and the data scripts all use it.
- Use npm workspaces. A monorepo tool (Turborepo, Nx) is unnecessary at this size.
- Python with `uv` suits the data pipeline, which fits your skills.

### 7.2 Tests: what to write first

1. **Matcher unit tests** (Vitest 5.1.2 for `core`):
   - every case in the section 5.2 table;
   - all 83 prefix pairs, generated from the dataset;
   - OCR-confusion cases;
   - INS formats;
   - class-context numbers;
   - name matches;
   - "no false positive" sentences.
2. **Dataset validation test:**
   - the file loads and matches `schema.json` (use Zod 4.6.7 or Ajv);
   - codes are unique after normalization;
   - enums are valid;
   - every claim has a `source`;
   - no `e_type` outside the controlled vocabulary.

   This test alone would have caught every problem in the dataset table in section 2.
3. **Highlight rendering:** the segment builder never emits HTML, and `<script>` in the text renders as text.
4. **Mobile:** `jest-expo` (58.0.17) for component tests. Test OCR by feeding fixture *strings* into `core`. Don't test the camera in CI.

### 7.3 Lint, format, CI

- ESLint (`eslint-config-expo` is already in the skeleton) plus Prettier 3.x. Add the Prettier config at the root.
- Add a GitHub Actions workflow on push and PR: `actions/checkout@v7`, `actions/setup-node@v7` (latest releases v7.0.1 and v7.2.0) with Node 22, then `npm ci`, `npm run lint`, `npm test`, and `uv run data/scripts/validate.py`.
- Turn on branch protection for `main` (require CI) once CI exists. That prevents a repeat of the conflict-marker commit.
- Turn on Dependabot or Renovate for npm. Expo SDK upgrades are easiest one SDK at a time.

### 7.4 Privacy (recommendation)

- Process images on the device. Never upload them. Delete the captured file after OCR, because `takePictureAsync` saves to the cache directory ([expo-camera docs](https://docs.expo.dev/versions/latest/sdk/camera/)).
- Store the profile and history only on the device, and add a "clear data" button.
- The OFF barcode call sends only the barcode. Mention it in a short privacy policy, which both stores require.

---

## 8. Open decisions for you (before design)

1. **Platform:** Expo native app with a dev build (recommended), a PWA first, or both? Android only at first? Android only avoids needing an Apple account and iOS builds from Linux.
2. **Target region and users:** India (INS numbers, FSSAI, Hindi/Tamil), EU, or global? This decides which regulations, languages and allergen lists come first.
3. **Halal model:** which authorities to show (MUI, JAKIM, IFANCA, a local body?), and whether to show several side by side or let users pick one. Halal could also be dropped from the MVP until it is sourced properly.
4. **Data license:** build on the OFF taxonomy (fast, multilingual, ODbL share-alike) or build only from regulations and EFSA (slower, no share-alike)?
5. **LLM explainer:** keep it (needs a backend and a key-proxy) or drop it from the MVP?
6. **Web app:** keep it maintained (migrate off CRA) or freeze it once mobile ships?
7. **History rewrite** to purge committed photos: yes or no (P1.5). If yes, coordinate with Avannizz.
8. **Repo ownership:** consolidate into one repo under your account, or keep the team setup across `Notedpsyche/*` and `Avannizz/*`? Who are the active teammates?
9. **"Risk" presentation:** factual EFSA/regulatory statements only (recommended), or some summarized level? A summarized level raises liability.

---

## 9. Sources

**Repos and data (read via `gh` and local clones)**
- `Notedpsyche/Ingrii-website` @ `main` `e4fbca1`, `debugging` `3a87d03`: `backend/server.js`, `backend/gemini.js`, `backend/output.json`, `frontend/src/pages/{Home,Result}.js`, `.gitignore`.
- `Avannizz/Ingrii` @ `a21ac17`: `package.json`, `app/camera.tsx`, `app/upload.tsx`, `backend/additives.json`.
- Open Food Facts taxonomy: https://github.com/openfoodfacts/openfoodfacts-server/blob/main/taxonomies/additives.txt (commit `4036a88`, 2026-12-11). Repo license AGPL-3.0 (code). Data ODbL.
- Previous report: `docs/research/ingrii-github-overview.md`.

**Mobile and OCR**
- Expo SDK versions: https://docs.expo.dev/versions/latest/
- expo-camera: https://docs.expo.dev/versions/latest/sdk/camera/
- Expo Go: https://docs.expo.dev/workflow/expo-go/ · Development builds: https://docs.expo.dev/develop/development-builds/introduction/
- ML Kit: https://developers.google.com/ml-kit · Text Recognition v2: https://developers.google.com/ml-kit/vision/text-recognition/v2 · Android: https://developers.google.com/ml-kit/vision/text-recognition/v2/android
- Apple Vision: https://developer.apple.com/documentation/vision/vnrecognizetextrequest · https://developer.apple.com/documentation/vision/recognizetextrequest
- VisionCamera: https://visioncamera.margelo.com/docs · https://visioncamera.margelo.com/docs/guides/frame-processors
- Infinite Red react-native-mlkit: https://github.com/infinitered/react-native-mlkit · https://docs.infinite.red/react-native-mlkit/text-recognition/
- react-native-ml-kit: https://github.com/a7medev/react-native-ml-kit
- tesseract.js: https://github.com/naptha/tesseract.js
- npm registry metadata (versions and dates): https://registry.npmjs.org/<package>

**Regulation and data**
- Reg. (EC) 1333/2008: http://publications.europa.eu/resource/celex/32008R1333 (EUR-Lex: https://eur-lex.europa.eu/eli/reg/2008/1333/oj)
- Reg. (EU) 1129/2011 (Union list): http://publications.europa.eu/resource/celex/32011R1129
- Reg. (EU) 1169/2011 (food information, allergens, additive labelling): http://publications.europa.eu/resource/celex/32011R1169
- Reg. (EU) 257/2010 (re-evaluation programme): http://publications.europa.eu/resource/celex/32010R0257
- Reg. (EU) 2022/63 (E171): http://publications.europa.eu/resource/celex/32022R0063
- EFSA E171 opinion, EFSA Journal 2021, doi:10.2903/j.efsa.2021.6585
- EU additives database: https://food.ec.europa.eu/food-safety/food-improvement-agents/additives/database_en
- FSSAI Labelling & Display Regs 2020 compendium: https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Labelling_Display_04_01_2022.pdf
- FDA Substances Added to Food: https://www.fda.gov/food/food-additives-petitions/substances-added-food-formerly-eafus
- FDA Red No. 3: https://fda.gov/food/hfp-constituent-updates/fda-revoke-authorization-use-red-no-3-food-and-ingested-drugs · https://govinfo.gov/content/pkg/FR-2025-01-16/pdf/2025-00830.pdf
- FDA allergens: https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies
- Open Food Facts API: https://openfoodfacts.github.io/openfoodfacts-server/api/ · Terms: https://world.openfoodfacts.org/terms-of-use
- ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/
- MUI cochineal fatwa (No. 33/2011): https://halalmui.org/en/mui-cochineal-fatwa-decision-taken-from-the-opinions-of-many-experts/ · fatwa PDF: https://mui.or.id/storage/fatwa/26e98379c16e2af8fbad2b1d95e066d9-lampiran.pdf (not opened)
- OIC/SMIIC halal standards: https://smiic.org/en/content/573
- Codex GSFA Online: https://www.fao.org/gsfaonline/ (returned 403 to automated fetch)

**Security, tooling and policy**
- Gemini API key guidance: https://ai.google.dev/gemini-api/docs/api-key · models: https://ai.google.dev/gemini-api/docs/models
- Deprecated Gemini JS SDK: https://github.com/google-gemini/generative-ai-js
- GitHub, removing sensitive data: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- Express 5 migration: https://expressjs.com/en/guide/migrating-5.html
- CRA deprecation: https://react.dev/blog/2025/02/14/sunsetting-create-react-app
- App Store Review Guidelines 1.4.1: https://developer.apple.com/app-store/review/guidelines/
- GitHub Actions: https://github.com/actions/checkout · https://github.com/actions/setup-node
