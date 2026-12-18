# Additive dataset: proposed format (draft for discussion)

**Status:** proposal, not yet agreed. Written so the backend (data pipeline) and the web app can be built against the same contract.

**Why now:** the app currently ships `web/public/data/additives.json`, a mechanical conversion of the old dataset with no sources. The app reads it only through `web/src/data/index.ts`, so a better dataset can drop in without touching the screens, as long as we agree on its shape.

## 1. What is wrong with the legacy data (facts, from `additives.json`)

- 588 records, but 27 codes appear more than once with conflicting entries.
- `risk` is empty for 369 records and `bannedIn` for 412.
- `halal` is one value per additive and 391 of 588 are "doubtful", so a halal profile flags most things. Real rulings differ by authority (see `docs/research/ingrii-improvement-plan.md` §4.2).
- Risk and ban text are free prose ("almost 50 countries has banned the use of it in baby food") with no source.
- `type` has 78 distinct strings (75 ignoring capitalisation) for what are really a few dozen classes, e.g. "Miscellaneous - Citric Acid and its Salts".
- Nothing records where a fact came from or when it was checked.

## 2. Proposed file

One JSON file, `additives.json`, one record per additive, shipped inside the app and also published at a stable URL.

```jsonc
{
  "schema_version": 1,
  "data_version": "2026-12-20.1",        // changes whenever content changes
  "generated": "2026-12-20",
  "license": "ODbL-1.0",                  // or whatever the sources require (see §4, item 1)
  "additives": [
    {
      "code": "E102",                     // key: "E" + digits + optional lower-case letter. Unique.
      "ins": "102",                       // Codex INS number; null if none
      "eu_e_number": true,                // is it on the EU Union list under this E-number
      "names": { "en": ["Tartrazine"], "hi": [] },
      "classes": ["colour"],              // controlled vocabulary, see §4
      "origin": "synthetic",              // plant | animal | synthetic | mineral | microbial | varies | unknown
      "summary": "Synthetic yellow azo dye used in drinks, sweets and snacks.",
      "diet": {
        "vegan": "yes",                   // yes | no | maybe | unknown
        "vegetarian": "yes",
        "halal": [                        // one entry per authority; [] = no ruling recorded
          { "authority": "…", "status": "halal", "condition": null, "source": "https://…", "checked": "2026-12-20" }
        ]
      },
      "regulatory": [                     // per jurisdiction, with a citation
        { "jurisdiction": "EU", "status": "authorized", "note": null,
          "legal_ref": "Reg. (EC) 1333/2008, Annex II", "source": "https://…", "as_of": "2026-12-20" }
      ],
      "label_warnings": [                 // mandatory label text, only if sourced
        { "jurisdiction": "EU", "text": "May have an adverse effect on activity and attention in children",
          "legal_ref": "Reg. (EC) 1333/2008, Annex V", "source": "https://…" }
      ],
      "evaluations": [                    // scientific opinions, only if sourced
        { "body": "EFSA", "date": "YYYY-MM-DD", "adi_mg_per_kg_bw": null, "summary": "…", "source": "https://…" }
      ],
      "issues": [],                       // known data problems, e.g. "conflicting-sources"
      "updated": "2026-12-20"
    }
  ]
}
```

All values above are illustrative. Nothing in this example has been verified.

### Rules

1. `code` is unique and normalised (`E150a`, never `E150A`). INS-only additives (no EU E-number) still use `E###` as the key; `eu_e_number: false` says so. The app already treats "INS 330" and "E330" as the same key.
2. Missing data is `null`, an empty list, or `"unknown"`, never an empty string and never a guess.
3. **Every claim in `diet.halal`, `regulatory`, `label_warnings` and `evaluations` has a `source` URL and a date.** A record with no claim is allowed; an unsourced claim is not.
4. No free-text risk score. Show regulatory status and cited evaluations instead.
5. Wording follows the source: "not authorized in the EU", not "banned in 50 countries".

## 3. Mapping from the legacy fields

| Legacy / current field | Proposed | Note |
| --- | --- | --- |
| `code` | `code` | unchanged; duplicates must be merged or resolved |
| `name` | `names.en[]` | split on `/`, `,` and brackets; the app's alias logic reads this |
| `info` | `summary` | keep short; long legacy prose is not sourced |
| `type` | `classes[]` | controlled vocabulary |
| `halal` (single value) | `diet.halal[]` | per authority; legacy "doubtful" has no direct equivalent |
| `risk` | `evaluations[]`, `label_warnings[]` | only what can be cited |
| `bannedIn` | `regulatory[]` | per jurisdiction with legal reference |
| `issues` | `issues` | |
| (none) | `diet.vegan`, `diet.vegetarian` | enables the two disabled profile switches |
| (none) | `ins`, `origin`, `eu_e_number` | |

## 4. Open choices for go3-14 and Saivarad

1. **Sources and license.** Building from the Open Food Facts additives taxonomy makes the dataset an ODbL derivative (share-alike). Building only from regulations and EFSA opinions avoids that but is more work. Plan §4.1 has the details.
2. **Which halal authorities** to include first, or leave halal out until they are sourced. A single "halal / doubtful" flag is what we are replacing.
3. **Region first.** India (FSSAI) or the EU. This decides which `regulatory` entries are mandatory.
4. **Class vocabulary.** Suggest the Codex functional classes (colour, preservative, emulsifier, …), so labels like "Acidity regulator (330)" and the data use the same words.
5. **Variants** such as E160a(i)/(ii) and E407a: separate records, or one record with `variants`. The matcher currently drops the roman-numeral part.
6. **Allergens.** The app finds allergen words in label text itself. Say if the data should also carry allergen notes (only when sourced).
7. **Who owns validation.** Suggest a JSON Schema in the data repo plus a test that fails on the rules in §2.

## 5. Delivery

- **Default: bundled file.** The app ships one `additives.json`; scanning, matching and search work offline with no server. This is the current behaviour.
- **Optional update path** (the only thing the backend needs to serve for this): `GET /v1/dataset` returns the file with an `ETag`; the app checks on start-up when online and swaps in a newer `data_version`. If the server is down, the bundled copy is used.
- **Error reports:** the detail screen currently opens a prefilled GitHub issue. A `POST /v1/reports` could replace it later; it is not needed first.
- **Barcode lookups** go straight to Open Food Facts from the app, sending only the barcode. A caching proxy is possible but optional.
- The server must never receive photos or label text.

## 6. What changes in the app when this lands

- `web/src/data/types.ts` and `index.ts`: read the new shape (a small adapter at first, so the screens keep working).
- Flags: halal evaluated per the authority the user picks in their profile; vegan and vegetarian switches enabled.
- Detail screen: lists each claim with its source link and date, replacing "No sources are recorded yet".
- Tests: the dataset test in `web/src/data/dataset.test.ts` checks the rules in §2.
