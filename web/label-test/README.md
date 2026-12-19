# Label reading test

Measures how well a reader copies real Indian labels. Nutrition numbers, additive codes and ingredient names are scored separately, and invented values are counted.

- `packs.json`: the packs and their photo links. Photos are from [Open Food Facts](https://world.openfoodfacts.org) contributors (CC BY-SA) and are downloaded, not committed.
- `answers/<barcode>.json`: what is printed on each pack, in the `Answer` format in `score.ts`. Mark it `checked` only after a person has compared it with the photo.
- `run.mjs`: reads every pack that has an answer, scores it and writes `results/<reader>.json`.

```sh
node label-test/fetch-photos.mjs
node label-test/run.mjs device
node label-test/run.mjs claude-haiku-5-5   # sends photos to the Claude API, needs credentials, costs money
```

**Status:** no answers are written yet, so no reader has been run or scored.
