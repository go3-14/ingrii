# Label reading test

Measures how well a reader copies real Indian labels. Nutrition numbers, additive codes and ingredient names are scored separately, and invented values are counted.

- `packs.json`: the packs and their photo links. Photos are from [Open Food Facts](https://world.openfoodfacts.org) contributors (CC BY-SA) and are downloaded, not committed.
- `answers/<barcode>.json`: what is printed on each pack, in the `Answer` format in `score.ts`. Mark it `checked` only after a person has compared it with the photo.
- `run.mjs`: reads every pack that has an answer, scores it and writes `results/<reader>.json`.

```sh
npm ci                                     # in web/, then:
cd label-test && npm ci --ignore-scripts   # test-only packages, kept out of the app
cd ..
node label-test/fetch-photos.mjs
node label-test/run.mjs device             # tesseract.js, what the app uses today
node label-test/run.mjs paddle             # PaddleOCR tiny model, also on-device
node label-test/run.mjs claude-haiku-5-5   # sends photos to the Claude API, needs credentials, costs money
```

Add `--rescore` to score saved readings again after changing the parser, matcher or answers.

## Results (19 December 2026, 37 packs)

| Reader                         | Nutrition numbers right | Wrong | Left blank | Additive codes right | Ingredient names right | Seconds per pack |
| ------------------------------ | ----------------------- | ----- | ---------- | -------------------- | ---------------------- | ---------------- |
| tesseract.js (current app)     | 53 of 305 (17%)         | 33    | 219        | 67 of 119 (56%)      | 53%                    | 1.8              |
| PaddleOCR v6 tiny (about 6 MB) | 156 of 305 (51%)        | 7     | 142        | 64 of 119 (54%)      | 43%                    | 1.1              |
| Claude models                  | not run                 |       |            |                      |                        |                  |

The code scores use the matcher as improved in Phase 2. With the Phase 1 matcher they were 57 and 56 of 119. The matcher was adjusted on these same packs. On the typed-out text it finds every printed code and no others (`matcher.test.ts`), so the codes still missing are misread photos.

When PaddleOCR gives a nutrition number it is right 96% of the time (156 of 163). Neither on-device reader meets the target of about 95% of all numbers and codes. PaddleOCR read 13 of the 37 nutrition tables at 80% or better, and got nothing right on 11.

Limits of this test:

- Every answer is a draft: read from the photo by Claude Haiku. Disputed nutrition tables were checked by a stronger model against the photo. No person has confirmed them yet. Because Claude wrote the answers, a Claude reader may score a little too well against them.
- The parser was adjusted while looking at these same packs, so new packs may score lower.
- These are strangers' photos: many are tilted, blurred or cropped. Photos taken with guidance in the app may do better. That is untested.
- Speeds are from a laptop, not a phone.

## Found along the way

- Some packs print two saturated fat values, depending on the oil used in the batch (Lay's, Bingo).
- Some print values only per serving or per pack (Amul Kool, Epigamia), and some as a sentence instead of a table (Horlicks, Kissan).
- Open Food Facts values are often for another pack version or the wrong unit, so check them against a photo.
- The Maggi pack 8901058023800 and the Haldiram's Gulab Jamun are export packs. The Maggi is a lead for India vs abroad (#6).
