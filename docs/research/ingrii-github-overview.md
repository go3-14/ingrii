# Ingrii on GitHub: overview of what exists and what is implemented

Date of investigation: 2026-12-17. Sources: `gh` CLI output for the authenticated account `Notedpsyche`, plus read-only clones in `/tmp/claude-1000/s/738076337663/scratchpad/ingrii-clone/`. No code from the repos was run, installed or built. Statements marked **Assessment** are my interpretation. Everything else is backed by the cited file, commit or command.

---

## 0. Which repos were examined

`gh repo list --limit 200` found one repo under your account with "ingrii" in the name. `gh search repos ingrii` found two more, owned by a teammate, that you have access to or have committed to. `gh api user/orgs` returned no organizations.

| Repo | Owner | Visibility | Your access | Relationship |
|---|---|---|---|---|
| `Notedpsyche/Ingrii-website` | you | public | admin | **Your repo.** React web app + Node backend. |
| `Avannizz/Ingrii` | Avannizz (Avannish L) | **private** | push | Earlier Expo / React Native mobile app attempt (Aug 22-23 2025) |
| `Avannizz/Ingrii_website` | Avannizz | public | read | Snapshot/copy of your repo's `debugging` branch plus 2 sample images |

Other "ingri*" search hits (for example `ingriiid1206/*`, `ingridddx/*`, `tinaapatel/ingriily`) are unrelated personal profile repos and were ignored.

**What the project is** (no README states a purpose; this comes from the code): **INGRII** is a food-label / ingredient scanner. The user uploads or photographs a product label. OCR (Tesseract) pulls out the text. The text is matched against a dataset of 588 food additives (E-numbers), and the app shows each match's description, type, halal status, risk factor and countries where it is banned. One branch also has a Gemini-powered chatbot about additives. Sources: `backend/server.js`, `backend/data.js`, `frontend/src/pages/*` in `Notedpsyche/Ingrii-website`.

---

## 1. `Notedpsyche/Ingrii-website` (your repo)

### 1.1 Metadata
From `gh api repos/Notedpsyche/Ingrii-website` and `/languages`:
- Public, not a fork, default branch `main`, license **Apache-2.0** (`LICENSE`), no description, no topics, no homepage.
- Created 2025-08-25T17:32Z, last pushed 2025-09-19T04:45Z, updated 2025-10-26. The newest commit on any branch is dated 2025-08-27. The 09-19 push did not add commits that are visible now. It may have been a branch push or deletion (not determinable).
- Languages (bytes): JavaScript 425,548; CSS 3,024; HTML 1,721. Most of the "JavaScript" is the dataset file `backend/data.js` (412,917 bytes).
- Branches: `main` (e4fbca1), `debugging` (3a87d03), `web-app-styling` (9b72acb).
- Issues/PRs: **none** (open or closed). Releases/tags: **none**.
- Contributors (`/contributors`): naseem9787 (4), Avannizz (3), go3-14 (2, commits authored as "Gopi"), Notedpsyche (2). Commit authorship in `git log` also shows "Avannish L" for Avannizz.

### 1.2 Documentation
- `README.md` contains only the line `# Ingrii-website`. It states no goals, setup steps or usage.
- `frontend/README.md` is the unchanged Create React App boilerplate.
- There is no docs folder, roadmap, TODO list, CLAUDE.md, CI config or `.github/` directory.

### 1.3 Branch structure and history (important)
`git log --all --graph` shows the branches **diverging**, and **`main` is not the most complete branch**:

```
f443b00 Initial commit (Notedpsyche, 08-25)
c7cf504 First commit (Notedpsyche, 08-25)   - backend + CRA frontend skeleton
5615042..ae63ec5 (08-26) asset uploads by Avannish L / naseem9787 (UI PNGs from a design tool)
 |
 +-- main line:
 |    f9ccb01 Gopi "my local changes before new code"  - adds gemini.js, output.json, edits server.js
 |    2317115 Gopi "added chatbot"                       - chatbot.js, recent.js, App routes; commits merge-conflict markers into Home.js
 |    e4fbca1 naseem9787 "Add files via upload"          - Vectorgrey/Vectorred PNGs  <-- main HEAD
 |
 +-- styling line (from ae63ec5):
      2d8d0a9, 7fd0696, f298f64 (Avannish L) header/camera logo  <-- web-app-styling base
      1fa4921, 5d678ac  asset uploads
      dd83ef7 "Home page done", 8db9a6b "Home and result styling done", 88ce247 "minor change to chatbot UI in profile"
        |-- 9b72acb naseem9787 uploads 2 PNGs              <-- web-app-styling HEAD
        |-- 796254f Notedpsyche "to fix some ... isuee"   - rewrites server.js (sharp preprocessing, /search, serves build)
            3a87d03 Notedpsyche "final"                   - LAN IP -> localhost  <-- debugging HEAD
```
The whole project was built over about 3 days (2025-08-25 to 2025-08-27). Commit times cluster tightly, which suggests a hackathon-style sprint (**Assessment**).

### 1.4 Tech stack (from manifests)
- **Backend** (`backend/package.json`), Node.js/CommonJS:
  - `main`: express ^5.1.0, cors, multer ^2.0.2, tesseract.js ^6.0.1, @google/generative-ai ^0.24.1, dotenv, node-fetch ^3.
  - `debugging`: express ^4.21.2, cors, multer, **sharp ^0.34.3**, tesseract.js. The Gemini, dotenv and node-fetch dependencies were removed.
  - `backend/eng.traineddata` (5.2 MB): Tesseract English model committed to the repo.
  - No `start` script. `test` is the npm placeholder that exits 1.
- **Frontend** (`frontend/package.json`): Create React App (`react-scripts` ^5.0.1), React ^19.1.1, react-router-dom ^6.30.1, react-icons ^5.5.0, Testing Library packages, `"proxy": "http://localhost:5000"`.
- Root `package-lock.json` is an empty lockfile (`"packages": {}`).
- Tooling: only CRA's default ESLint config (`eslintConfig` in `frontend/package.json`). No CI, formatter config or Docker.

### 1.5 The dataset
- `backend/data.js` exports `footData` (sic), an array of **588** additive records (`grep -c e_code`). Each record has the fields `id, e_code, title, info, e_type, halal_status, risk_factor, countries_banned`.
- `backend/output.json` (main only) holds the same 588 records as JSON.
- Data quality, measured on `data.js`:
  - Only 562 unique `e_code`s among 588 entries, so some codes are duplicated.
  - `risk_factor` is `null` in 369 records and `countries_banned` is `null` in 412.
  - `halal_status` values: Doubtful 391, Halal 196, `not halal` 1. The casing is inconsistent.
  - `e_type` labels mix spellings, for example `Colours` (57) and `Coloring` (19), plus trailing spaces such as `'Emulsifier '`.

### 1.6 What is implemented on `main` (default branch)
**Backend `backend/server.js` (main):**
- `POST /upload` (lines 29-51): multer saves the file to `uploads/`, `Tesseract.recognize(..., "eng")` runs on it, records whose `e_code` appears in the OCR text are returned as `{success, extracted, matched}`, and the file is deleted.
  - The `uploads/` folder is not created by the code (the `debugging` branch fixes this).
- `POST /chat` (lines 54-76): builds a prompt containing the user message **plus the entire dataset as JSON** and sends it to Gemini `gemini-1.5-flash` through `@google/generative-ai`, using the `GEMINI_API_KEY` environment variable.
- Listens on port 5000.

**`backend/gemini.js` (main):** an alternative Express `Router` with a `/chat` route that looks up the dataset first and calls the Gemini REST API (`gemini-pro`, v1). It is **dead code**: `server.js` never imports it, and it uses ESM `import` syntax while `package.json` has no `"type": "module"`, so it would not load as-is.

**Frontend (main):**
- `App.js`: header with links and the routes `/` Home, `/result` Result, `/recent` Recent, `/chat` Chatbot.
- `pages/Home.js`: file-upload handler posts to `http://localhost:5000/upload`, stores the result and saves the top match to `localStorage.recentSearches` (keeps 10).
- `pages/Result.js`: shows the uploaded image and the OCR text with matched codes highlighted (through `dangerouslySetInnerHTML`), plus a card per match.
- `pages/recent.js`: lists recent searches from localStorage.
- `pages/chatbot.js`: simple chat UI that POSTs to `/chat` (uses the CRA proxy).

**Blocking defect on `main`:** `frontend/src/pages/Home.js` lines 25-46 contain **unresolved git merge-conflict markers** (`<<<<<<< HEAD`, `=======`, `>>>>>>> bff960f (added chatbot)`), introduced in commit 2317115 ("added chatbot"). The HEAD side also references `uploadIcon` (line 70), which is never imported. The frontend on `main` therefore **will not compile**. (Inferred from the source; no build was run.)

### 1.7 What is implemented on `debugging` (the most complete web version)
**Backend `server.js` (debugging):**
- Creates `uploads/` if it is missing (lines 18-19). The multer upload limit is 5 MB (line 30).
- `POST /upload` (lines 34-78):
  - Returns 400 if no file was uploaded.
  - Preprocesses the image with **sharp**: rotate, resize to width 1024, grayscale, normalize, threshold 150, save as PNG.
  - Runs Tesseract on the preprocessed image.
  - Matches `e_code` substrings case-insensitively.
  - Deletes both files afterwards.
- `POST /search` (lines 81-90): manual text search. It returns records whose `e_code` appears in the query. It does **not** search by name.
- Serves `../frontend/build` as static files, with a catch-all route returning `index.html` (lines 93-101). Listens on `0.0.0.0:5000`.
- **No chatbot endpoint.** The Gemini integration from `main` does not exist on this branch.

**Frontend (debugging):**
- `App.js`: routes `/`, `/result` and `/profile`. The old header, Recent page and Chatbot page are gone.
- `pages/Home.js` (373 lines): styled to match the design assets.
  - Custom header with tab navigation (Home/Results/Profile) and a header search box that calls `/search` on Enter (line 194).
  - Upload from file and from camera (`capture="environment"`, line 272), both posting to `/upload`.
  - A manual search box that calls `/search` on Enter (line 245).
  - A full-screen loading overlay.
  - An "AI CHATBOT" panel (lines ~295-370) that is **UI-only**: a `<textarea>` with no state and no submit handler.
- `pages/Result.js` (285 lines): the same highlight-and-cards logic as main, inside the styled layout.
- `pages/Profile.js` (243 lines): a styled page with a header, a search input that is not connected to anything, and the same placeholder chatbot panel. It contains no profile functionality. Its `highlightText` function is copied from Result but never receives props, because `App.js` renders `<Profile />` with none.
- Commit 3a87d03 switched the hardcoded API host from a LAN IP (`172.16.98.73`) back to `localhost`. Both `Home.js` and `Result.js` hardcode `http://localhost:5000`.
- Commit 796254f committed `backend/uploads/1756274782194.jpg` (3.2 MB) and its `_resized.png`. These are user test images left in the repo.
- File `Headers` at the repo root (from dd83ef7) is an accidental paste of `git log` output with ANSI colour codes in it. It is not code.

### 1.8 `web-app-styling` branch
It ends at 9b72acb, which only adds `Framewww2final.png` and `Groupuser.png` on top of 88ce247. Compared with `main`, it deletes `chatbot.js` and `recent.js` (`git diff e4fbca1 origin/web-app-styling --stat`). It is otherwise the styling line before Notedpsyche's backend fixes.

### 1.9 Tests
- The only test-related file is `frontend/src/setupTests.js`, the CRA default that imports jest-dom.
- There are **no test files** on any branch. The backend `npm test` script is the placeholder that exits 1.

---

## 2. `Avannizz/Ingrii` (private, mobile app attempt)

Metadata (`gh api repos/Avannizz/Ingrii`): private, created 2025-08-22, last push 2025-08-23. It has no license and a single branch `main`. Languages: TypeScript 14,396; Python 6,144; Kotlin 4,599; JS 1,033; CSS 58. There are no issues, PRs or releases.

History (5 commits):
- a89fa44 "Initial commit" (Avannish L, 08-23)
- 8729732 "first commit"
- 699b3c8 asset upload (naseem9787)
- 7a6dfce "added backend" (Gopi) and merge 25ade97
- a21ac17 "final push" (Avannish L, 08-23 23:51)

Stack (`package.json`, `app.json`):
- Expo SDK ^53 with expo-router ~5.1, React Native 0.79.5, React 19.0.
- NativeWind / Tailwind, expo-camera, expo-image-picker, react-native-vision-camera and tesseract.js.
- App name/slug `ingredientTrack_app`, Android package `com.anonymous.ingredientTrack_app`.
- A generated `android/` folder (43 files, Kotlin `MainActivity`/`MainApplication`). These were not inspected in detail and look like Expo prebuild output.

Implemented:
- `app/_layout.tsx`: stack containing `(tabs)` and `camera`.
- `app/(tabs)/_layout.tsx`: custom floating black tab bar with Home, History (shown as "Search") and Profile, using image-backed tab icons.
- `app/(tabs)/index.tsx`: a background image with an "Open Camera" button that pushes `/camera`.
- `app/(tabs)/history.tsx` and `profile.tsx`: **placeholders** that only render the text "History" and "Profile".
- `app/camera.tsx`: camera permission check, take photo or pick from gallery, then on-device **tesseract.js OCR** and E-code matching against `./additives.json`.
  - That import path (`app/additives.json`) **does not exist**. The file is at `backend/additives.json`, so this screen would fail to bundle (inferred, not run).
  - It also uses the older `Camera`/`CameraType` expo-camera API. Whether that works with expo-camera 16 is unverified.
- `app/upload.tsx`: picks an image and POSTs it to `http://172.16.98.90:8000/upload-image` (hardcoded LAN IP).
- `components/cameraPreview.tsx`: photo preview with a "retake" button. Nothing imports it (not verified exhaustively).

Python backend:
- `backend/main.py` is **not Python**. Its contents are a TypeScript/React Native copy of `camera.tsx`, so it was probably overwritten by mistake.
- The committed `backend/__pycache__/main.cpython-312.pyc` (`strings` output) shows that an earlier real `main.py` was a **Flask** app with CORS, Pillow, an `uploads` dir, a `POST /upload-image` route, OCR, and a JSON response with `file_name`, `extracted_text` and `found_additives`. That source is lost from the repo.
- `backend/project/one.py`: a standalone OpenCV + pytesseract script (grayscale, median blur, Otsu threshold, `--oem 3 --psm 6`) that matches by e_code or title.
  - It reads `m['risk']`, but the dataset key is `risk_factor` (`grep -o '"risk[a-z_]*"'` finds only `risk_factor`), so it would raise `KeyError` on any match.
- `backend/project/test.py`: an OCR experiment with a hardcoded Windows Tesseract path.
- `backend/additives.json`: the same 588-record dataset.
- Committed artifacts include `backend/uploads/photo.jpg` (8.3 MB), `.idea/`, `.vscode/` and `android/app/debug.keystore` (Expo's standard debug key, not a release secret).

Tests: none. The README is the unchanged `create-expo-app` boilerplate.

---

## 3. `Avannizz/Ingrii_website` (public, Avannizz)
- Created 2025-09-13, with one commit pushed on top of the history: 183396e "Initial commit" (Avannish L, 2025-09-13).
- Its history is identical to your `debugging` branch up to 3a87d03, and 183396e only adds `backend/uploads/ex1.jpeg` and `ex2.jpeg` (`git show --stat 183396e`; `git diff 3a87d03 183396e` excluding images and lockfiles is empty).
- In other words, it is a re-hosted copy of your `debugging` branch with two example label images. Contributors: Avannizz 10, naseem9787 5, Notedpsyche 4.

---

## 4. Summary: implementation status

| Feature | Status | Where |
|---|---|---|
| Additive dataset (588 E-codes, halal/risk/bans) | Present, partly incomplete (many nulls, duplicates) | `backend/data.js`, `output.json`, `additives.json` |
| Image upload, OCR, E-code matching (web) | **Implemented** | `server.js` `/upload` (main and debugging) |
| Image preprocessing with sharp | Implemented | `debugging` `server.js:43-50` |
| Manual / header text search | Implemented (E-code only, no name search) | `debugging` `/search` + `Home.js` |
| Result page with highlighted codes and info cards | Implemented | `Result.js` (both branches) |
| Camera capture on web | Implemented via `<input capture>` | `debugging` `Home.js:272` |
| Recent searches (localStorage) | Implemented on `main` only | `main` `recent.js`, `Home.js` |
| Gemini chatbot | Backend + UI on `main` only. Absent on `debugging`, where the chat panel is a non-functional textarea | `main` `server.js:54-76`, `chatbot.js` |
| Profile page | Placeholder UI only | `debugging` `Profile.js` |
| Production serving (Express serves React build) | Implemented on `debugging` | `server.js:93-101` |
| Mobile app (Expo) | Skeleton: tabs, camera/OCR screen with a broken import, placeholder History/Profile | `Avannizz/Ingrii` |
| Python OCR backend | Experiments only. The Flask source was lost (only the .pyc remains) | `Avannizz/Ingrii/backend` |
| Auth, user accounts, database | **Not present** anywhere | none |
| Tests, CI, docs | **Not present** | none |

---

## 5. Gaps, inconsistencies and next steps (Assessment)

1. **The default branch is broken.** `main` has merge-conflict markers in `Home.js`. The working, styled app is on `debugging`, but it lost the chatbot and recent-searches features. A reconciliation merge is needed: take `debugging` as the base, then port in `/chat`, `chatbot.js` (into the existing chat panel) and the recent-searches logic, and make that `main`.
2. **Matching is naive substring search.** `text.includes(e_code)` causes false positives: 99 code pairs are prefixes of each other (for example E100 inside E1000, E110 inside E1100). Label text often writes "E 330" or "INS 330", or uses additive names instead of codes, and none of these match. Better options: regex with word boundaries, normalizing spaces and hyphens, accepting "INS" numbers, and searching by `title` (the Python `one.py` already tries title matching).
3. **XSS risk.** `Result.js` injects raw OCR text through `dangerouslySetInnerHTML`. OCR'd text could contain `<`, so it should be escaped before highlighting.
4. **The chatbot prompt sends the entire 400 KB dataset on every message** (`main` `server.js:64`). That is slow and costly. Retrieving only the matching records, as `gemini.js` attempts, is better. The model names `gemini-1.5-flash`/`gemini-pro` are probably outdated by now; check the current Gemini docs before reviving this.
5. **Data cleanup:** remove duplicate codes, normalize `halal_status` and `e_type` labels, and fill or flag null risk/ban fields. There should be one canonical dataset file rather than three copies (`data.js`, `output.json`, `additives.json`).
6. **Repo hygiene:**
   - Remove committed user photos (`backend/uploads/*`), the `Headers` file, and `.idea`/`__pycache__` in the mobile repo.
   - Move `eng.traineddata` out of git, or into Git LFS.
   - Replace hardcoded hosts (`localhost:5000`, LAN IPs) with an env/config value or the CRA proxy.
7. **No README, tests or CI.** Write a real README (purpose, setup, `GEMINI_API_KEY` requirement, how to run backend and frontend). Add backend tests for `/upload` and `/search` matching logic, and add a `start` script.
8. **The mobile app is far behind the web app.** Decide whether mobile is still in scope. If so, the quickest path is to have it call the web backend's `/upload` rather than run tesseract.js on-device.
9. Your repo has no description or topics, and the project is spread across three repos under two owners. Consolidating, or at least cross-linking them in READMEs, would make clear which one is canonical.
