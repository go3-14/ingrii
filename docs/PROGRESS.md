# Progress

Where the project stands now, for whoever works on it next. Claude Code loads this file through `CLAUDE.md`.
Keep it short and rewrite it rather than adding to the end: history is in git, details are in the issues.

**Last updated:** 23 December 2026, after marking doubtful numbers.

**The plan changed:** [PLAN.md](PLAN.md) now has eight steps in a new order. Steps 1 (names), 3 (tabs and results) and 5 (claims) are built, and step 2 (one substance list) and step 4 (reading) in part. The table below still uses the old phases, as the issues do.

## Where each phase stands

| Phase | Built | Still missing |
| --- | --- | --- |
| 1. Scan test (#13) | Test set, scorer, PaddleOCR in the app | Scores on our own phone photos. Pack answers not checked by a person |
| 2. Label logic (#14) | Code matching, nutrition facts, sourced additives and words | A person checks the 55 additive lines and 35 word lines, recording each in `web/src/data/reviews.ts` |
| 3. Website (#15) | Check step, nutrition results, typing a label in, examples | Real phones. Five people try it |
| 4. Lessons (#16) | Six lessons and the sample pack | Wording review. Five readers try it |
| 5. India vs abroad (#17) | The Abroad tab, with nine drafts: Fanta, KitKat, Coca-Cola, salted crisps, Sprite, Quaker oats, Doritos, Corn Flakes, Horlicks. More candidates in `docs/research/india-abroad-candidates.md` | A person checks each draft against both packs and fills in `checkedOn` in `web/src/compare/pairs.ts` |
| 6. Extras (#18) | Compare two scans (#9), claim check (#8), share picture (#10) | Wording review of the claim check. Send us a pack (#11) |
| 7. Public launch (#19) | Privacy page (draft), "Report a mistake" on results, additives and lessons, Open Food Facts credit on barcode results | Legal review, food expert review, cheap Android phones |

## Known problems

**Names** (`web/src/data/names.ts`, `web/src/data/words.ts`)

- 103 of 107 names picked as common on labels are recognised, up from 54. Missing, for want of an official definition: monoglycerides, inulin, taurine and edible gum.
- `explain()` recognises 98.7% of the 466 ingredients on our typed-out packs: 58% with an explanation, the rest as everyday foods. The everyday list was partly built from these packs, so new packs will score lower.
- The additive files and the word list are still separate files. Merging them into one list is the rest of step 2.
- "Did you mean" is tested on made-up misspellings, not on real misread photos.
- 13 of the ingredient word lines are new and nobody has checked them yet.

**Claim check** (`web/src/claims/`)

- 16 claims. The person ticks them on the check page, and each gets "Label agrees", "Label does not match" or "Cannot tell from the label", with FSSAI's rule.
- "Baked" (no rule) and "high protein" (needs ICMR's daily amounts, which we do not hold) always answer "cannot tell". Low sodium, immunity and "source of" claims are not covered.
- "100% fruit juice" rests on the government's press release of June 2024, not on the direction itself. FSSAI's 2025 advisory on "100%" claims has not been read: its site was down.
- The word lists for sugars, grains, fruits and fats are short and written by us. When any ingredient is unknown to us, nothing is concluded from a word being missing.
- We chose which dyes count as artificial: those FSSAI's standards give a chemical dye class, and Allura red. The wording is a draft nobody has reviewed.
- Tested on typed-out packs only, not on photo readings.

**Lessons** (`web/src/lessons/lessons.ts`)

- The wording of all six lessons is a draft that nobody has reviewed yet.

**Plain answer** (`web/src/nutrition/answer.ts`, `web/src/nutrition/terms.ts`)

- Results open with one sentence for the amount the person will eat, and each nutrition row opens to explain itself. The wording is a draft nobody has reviewed.
- Which portion shows first, and when something gets its own line, are our own cut-offs. A teaspoon of sugar is taken as 4 g, a kitchen figure with no official source.
- Protein, carbohydrate and energy have no plain meaning yet: FSSAI's labelling rules do not define them.

**Compare** (`web/src/compare/colours.ts`)

- Colours written only as words, such as "Caramel Color", are shown as printed, marked "not in our data", with no code. Only names the label itself calls a colour are found; a colour named with no colour word nearby is still missed.

**India vs abroad** (`web/src/compare/pairs.ts`)

- All nine pairs are drafts read from volunteers' photos on Open Food Facts. Each lists what to check first. The weakest: UK Fanta (2022, recipe seems to have changed), UK Coca-Cola (2020), Horlicks (UK pack is the instant kind) and Doritos (two different chilli flavours).
- Its typed-in values did not match the photos on several packs, so read the photos. The candidates file still holds the typed-in values.
- Sharing a pair as a picture is not built. It should wait until pairs are checked.

**Sources**

- The FSSAI labelling PDF (version IX) prints 1 July 2027 as the start date. Check which rules apply today before calling them current.

**Reading photos**

- The reader in the app is PaddleOCR (PP-OCRv6 tiny). On our test photos it gets 54% of nutrition numbers right, with 9 wrong. The old one got 17%, with 33 wrong. The target is about 95%, so the check step still matters. See `web/label-test/README.md`.
- The app warns about a blurry photo or glare before reading, and the person can use it anyway. The limits come from strangers' photos and drawn glare, so they need checking on real phone photos. A small bright spot is missed.
- The check page marks numbers to compare with the pack: 7 of the 9 wrong ones and 11 of the 164 right ones on our test photos. A number that was missed completely says "Not found", the same as one the label does not list. Additive codes are not marked.
- Not tried on a real phone yet: speed, memory and the live camera are unknown. The first use downloads about 10 MB.

**Privacy and reports** (`web/src/pages/PrivacyPage.tsx`, `web/src/report/`)

- The privacy page is a draft with no legal review, and says so.
- Reporting a mistake needs a GitHub account. People without one cannot report yet.

**Share picture** (`web/src/share/`)

- Not tried on a real phone or in a WhatsApp chat yet.
- It prints the site address only on a public https site, such as GitHub Pages.

**Look and feel** (`web/src/styles.css`)

- Four themes, picked in Me and kept on the device: Teal & Coral (dark, the default), Plum & Peach, Ink & Sky, and Light. Colours are tokens in `styles.css`; the list is in `web/src/theme/themes.ts`, and `contrast.test.ts` checks text contrast in every theme.
- Animations use the `motion` package with shared timings in `web/src/motion/config.ts`, and are off under reduced motion. Only seen in a headless browser and on a laptop, not on a real phone.
- Design work is paused until step 8 of the plan. The new screens are plain on purpose.
- Only the person's own avoid list and allergens turn a row red. The data has no sourced harm ratings, and halal results are hidden for the same reason.
- The Scan page now shows the camera in a card, not full screen. Its new frame has not been tried on a real phone.
- Still green: the PNG app icons (`icon-192`, `icon-512`, `apple-touch-icon`). The planned guide character is not built.

**Online test version** (https://gopi.is-a.dev/ingrii/)

- Every merge to `main` that passes CI is published there. Anyone with the link can open it.
- It shows a “Test version” bar (`web/src/ui/Shell.tsx`) and asks search engines to stay away (`web/index.html`). Remove both at the public launch, not before.
- A custom domain is planned. Profiles and history are stored per address, so testers start empty after the move.

## Decisions

- Additive data is based on foods sold in India, with FSSAI documents first. This replaced the format proposed in #2.
- Unsourced facts from the older data are hidden.
- India vs abroad has its own tab. A pair nobody has checked is shown as a draft, with what to check first.
- India vs abroad candidates come from Open Food Facts (open licence), not from scraping shops or brand sites. The abroad side is the UK, which prints per 100 g like India.
- Mistake reports go through GitHub issues while only testers use the app. Before the public launch, add an email link, so people without a GitHub account can report (decided 21 December 2026). The address is not chosen yet.

**Open, for both maintainers:** whether PaddleOCR is good enough to keep, and whether photos may ever go to an AI service (#13).

## Next

For a person:

1. Try the online test version on real phones: speed, memory, the live camera, and sharing to WhatsApp.
2. Take about 10 clear phone photos of Indian packs (ingredients and nutrition table), so the reader can be scored on them.
3. Review the wording of the six lessons and the claim check. #33 to #36 were merged without a review.
4. Read the privacy page (`/privacy`) and check every statement against how you use the app.
5. Check the additive and word explanations against their sources. Record each one in `web/src/data/reviews.ts` (the file says how); until then the app marks it "Not yet checked by a person".
6. Check the nine India vs abroad drafts against real packs; each page lists what to look at first. Next leads: Heinz ketchup, Maggi, Oreo, Pringles, Dairy Milk.

For both maintainers: read the new [PLAN.md](PLAN.md) and agree it, or say what to change. Then the issues are updated to match.

For Claude:

1. Check the blur, glare and doubtful number limits once there are phone photos. Then the rest of step 2 (one substance list).
2. Before launch: an email link for mistake reports, once the maintainers choose the address. It must carry the same details as the GitHub link and no label text.
