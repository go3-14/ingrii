# Progress

Where the project stands now, for whoever works on it next. Claude Code loads this file through `CLAUDE.md`.
Keep it short and rewrite it rather than adding to the end: history is in git, details are in the issues.

**Last updated:** 20 December 2026, after #27, #28 and #29 were merged.

## Where each phase stands

| Phase | Built | Still missing |
| --- | --- | --- |
| 1. Scan test (#13) | Test set, scorer, two on-device readers scored | Reader not chosen. Pack answers not checked by a person |
| 2. Label logic (#14) | Code matching, nutrition facts, sourced additives and words | A person checks the 55 additive lines and 22 word lines |
| 3. Website (#15) | Check step, nutrition results, typing a label in, examples | Real phones. Five people try it |
| 4. Lessons (#16) | Five lessons and the sample pack | Sixth lesson (front-of-pack claims). Wording review. Five readers try it |
| 5. India vs abroad (#17) | Comparison screen with made-up pairs | Real pairs, with photos of both packs |
| 6. Extras (#18) | Compare two scans (#9), claim check (#8) | Claim check fixes below. Share (#10), send us a pack (#11) |
| 7. Public launch (#19) | Nothing yet | Everything |

## Known problems

**Claim check** (`web/src/claims/claims.ts`)

- Claim words in the label text are read as ingredients. "Rolled Oats, Dates. No Added Sugar." is told that it names a sugar ingredient. Same for "Made with real fruit". Fix this first.
- "Mango Flavour" and "Best before date" count as fruit. "Apples" and "Strawberries" do not.
- Corn starch, rice bran oil and corn syrup count as grains other than wheat.
- A percentage inside brackets is given to the outer ingredient: "Fruit Filling (Sugar, Mango Pulp 12%)" shows as 12% fruit filling.
- The "no added sugar" headline reads like a verdict.
- Drinks are labelled "per 100 g" instead of "per 100 ml".

**Lessons** (`web/src/lessons/lessons.ts`)

- With a nutrition table, `lessonsFor` never offers the fat or ingredient order lessons.
- The percentage rule leaves out the exceptions in Regulation 5(2)(g).

**Compare** (`web/src/compare/colours.ts`)

- Colours written only as words, such as "caramel color", are not matched. Solve this before adding a real pair.

**Sources**

- The FSSAI labelling PDF (version IX) prints 1 July 2027 as the start date. Check which rules apply today before calling them current.

**Reading photos**

- The reader in the app (tesseract.js) got 17% of nutrition numbers right on our test photos, with 33 wrong. PaddleOCR tiny got 51%, with 7 wrong. The target is about 95%. See `web/label-test/README.md`.

## Decisions

- Additive data is based on foods sold in India, with FSSAI documents first. This replaced the format proposed in #2.
- Unsourced facts from the older data are hidden.
- Made-up pairs are never labelled as confirmed or checked.

**Open, for both maintainers:** which label reader to use, and whether photos may ever go to an AI service (#13).

## Next

1. Fix the claim check and lesson problems above.
2. Try PaddleOCR in the app, and score about 10 carefully taken phone photos.
3. Write the sixth lesson. Its sources are already in `web/src/claims/claims.ts`.
