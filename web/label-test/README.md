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
node label-test/run.mjs browser            # the app's own scan code, in Chromium (needs `chromium`)
node label-test/run.mjs paddle             # the same model in Node; also paddle-en and paddle-small
node label-test/run.mjs claude-haiku-5-5   # sends photos to the Claude API, needs credentials, costs money
```

Add `--rescore` to score saved readings again after changing the parser, matcher or answers.

## Results (20 December 2026, 37 packs)

| Reader                                   | Nutrition numbers right | Wrong | Left blank | Additive codes right | Ingredient names right |
| ---------------------------------------- | ----------------------- | ----- | ---------- | -------------------- | ---------------------- |
| **The app now**: PP-OCRv6 tiny, Chromium | 164 of 305 (54%)        | 12    | 129        | 65 of 119 (55%)      | 46%                    |
| PP-OCRv6 tiny, Node                      | 156 of 305 (51%)        | 7     | 142        | 64 of 119 (54%)      | 43%                    |
| PP-OCRv5 English (12 MB), Node           | 163 of 305 (53%)        | 15    | 127        | 44 of 119 (37%)      | 32%                    |
| PP-OCRv6 small (30 MB), Node             | 147 of 305 (48%)        | 14    | 144        | 41 of 119 (34%)      | 35%                    |
| tesseract.js, the app until #33          | 53 of 305 (17%)         | 33    | 219        | 67 of 119 (56%)      | 53%                    |
| Claude models                            | not run                 |       |            |                      |                        |

The app scores differently from Node because the browser prepares the photo with a canvas instead of OpenCV and sharp. tesseract.js was removed from the app and from this test, so its row can only be repeated from an older commit. It read ingredient names slightly better.

When the app gives a nutrition number it is right 93% of the time (164 of 176). No reader here meets the target of about 95% of all numbers and codes. On the typed-out text the matcher finds every printed code and no others (`matcher.test.ts`), so the codes still missing are misread photos.

Limits of this test:

- Every answer is a draft: read from the photo by Claude Haiku. Disputed nutrition tables were checked by a stronger model against the photo. No person has confirmed them yet. Because Claude wrote the answers, a Claude reader may score a little too well against them.
- The parser was adjusted while looking at these same packs, so new packs may score lower.
- These are strangers' photos: many are tilted, blurred or cropped. Photos taken with guidance in the app may do better. That is untested.
- Speeds are from a laptop, not a phone.

## Doubtful numbers (23 December 2026, 37 packs)

The check page marks numbers to compare with the pack (`src/nutrition/doubts.ts`): those the reader scored below 0.88, and those that do not fit with the energy. Nutrition photos only, read in Chromium:

|                           | Right numbers | Wrong numbers |
| ------------------------- | ------------- | ------------- |
| In total                  | 164           | 9             |
| Marked for low confidence | 9             | 6             |
| Marked for not fitting    | 2             | 1             |
| **Marked for either**     | **11**        | **7**         |

There were 12 wrong numbers before. Three were our own mistake: two columns read as one number ("47.44.6") gave 44.6. They are now left blank. Of 132 numbers not read, 43 are on a row whose name was read, and say "we could not read it". The other 89 say "Not found", as does anything the label does not list.

The two wrong numbers not marked are energy taken from the wrong column (3.4 for 454, 8.97 for 564). The limit was chosen on these same photos.

## Blur and glare warning (23 December 2026)

`src/ocr/photo.ts` warns before reading. Its limits were set on the 74 photos here, and on 8 well-read nutrition photos that were blurred, shaken and overexposed with ffmpeg, then read by the app in Chromium:

| Change to the photo         | Numbers right | Warned          |
| --------------------------- | ------------- | --------------- |
| None                        | 97%           | 0 of 8          |
| Blur, 5 px                  | 90%           | 1 of 8          |
| Blur, 7 px                  | 77%           | 6 of 8          |
| Shaken sideways, 13 px      | 81%           | 3 of 8          |
| Shaken sideways, 23 px      | 19%           | 8 of 8          |
| Bright spot, small          | 72%           | 1 of 8          |
| Bright spot, medium / large | 55% / 33%     | 8 of 8 / 8 of 8 |

Of the 74 real photos it warns on two: the one that is blurred (Knorr soup), and a studio picture of a pack front. The limits were chosen on these same photos, and the glare is drawn, not real, so both need checking on photos from real phones.

## Found along the way

- Some packs print two saturated fat values, depending on the oil used in the batch (Lay's, Bingo).
- Some print values only per serving or per pack (Amul Kool, Epigamia), and some as a sentence instead of a table (Horlicks, Kissan).
- Open Food Facts values are often for another pack version or the wrong unit, so check them against a photo.
- The Maggi pack 8901058023800 and the Haldiram's Gulab Jamun are export packs. The Maggi is a lead for India vs abroad (#6).
