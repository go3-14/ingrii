# Web stack check (2026-12-18)

What was checked before and during the build of the `web/` app, and what was **not**.

## Versions

Latest versions on the npm registry on 2026-12-18 (`npm view <pkg> version`): vite 8.4.4, react 19.3.1, typescript 7.1.2, tesseract.js 7.0.0, @zxing/browser 0.2.1, vite-plugin-pwa 2.0.0, vitest 5.1.2, idb 8.0.4, react-router-dom 7.18.8. The app uses these, except TypeScript, which is the `~7.0.2` the Vite template pinned (`web/package.json`).

GitHub Actions used in CI: `actions/checkout` latest release v7.0.1, `actions/setup-node` latest release v7.2.0 (`gh api repos/<repo>/releases/latest`); the workflow pins the major version `@v7`.

## OCR engine hosting

tesseract.js loads its worker, wasm core and language data from a CDN unless told otherwise. The app self-hosts all three (so OCR works offline and nothing is fetched from third parties at scan time), following the options documented in `node_modules/tesseract.js/docs/local-installation.md` (`workerPath`, `corePath` as a directory, `langPath`, `gzip: false`). The language file is `eng.traineddata` from https://github.com/tesseract-ocr/tessdata_fast. Its checksum is not pinned.

## Barcode reading in browsers

Native `BarcodeDetector` support is inconsistent, so the app uses it when present and falls back to ZXing (`@zxing/browser`, `BrowserMultiFormatOneDReader`). Per caniuse and MDN browser-compat-data (secondary aggregators; the live MDN table could not be retrieved):

- Firefox: not supported (caniuse, through Firefox 155).
- Safari on iOS: disabled by default from 17.0 (caniuse).
- Chrome on Android: supported (caniuse lists it from 152); desktop Chrome is partial and platform-dependent.
- MDN labels the API "Limited availability".

Sources: https://caniuse.com/mdn-api_barcodedetector_detect, https://caniuse.com/mdn-api_barcodedetector_barcodedetector, https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector

## Open Food Facts

`GET https://world.openfoodfacts.org/api/v2/product/<barcode>?fields=product_name,brands,ingredients_text` was called once for a public barcode (Nutella, 3017620422003) and once for an invalid code, to confirm the response shape (`status: 1` with a `product` object, or `status: 0`). Only the barcode is sent. Their terms and database license (ODbL) were not reviewed for this step; see `ingrii-improvement-plan.md`.

## What was tested, and what was not

Tested, in Firefox 160 (headless, driven by puppeteer-core), against the dev server and a production build:

- Scan screen with Firefox's fake camera; shutter on a text-free feed gives the "No text found" message.
- A generated, clean image of an ingredient list: OCR plus matcher found all 5 additives; profile flags, save to history, history search, detail pages, desktop split layout.
- A generated EAN-13 image of a real barcode: decoded through ZXing, looked up live on Open Food Facts, results shown.
- Offline: after the app and OCR engine had been cached, the server was stopped; the app reloaded, read the label and searched, with no errors.

**Not tested:**

- Real phones, Chrome on Android, Safari on iOS, the real camera (focus, torch, permission-denied state).
- OCR on real photos (curved, glossy or low-light labels). Accuracy on real labels is unknown; only a clean synthetic image was used.
- Barcode scanning from a live camera feed (only a still image was decoded).
- Installing the PWA to a home screen.
- The GitHub Actions workflow (it has not run).
