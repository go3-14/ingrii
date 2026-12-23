# Ingrii plan

Ingrii shows people in India what is really in their packaged food. It decodes the small print, puts the nutrition table in context, tests front-of-pack claims against FSSAI rules, and shows how the same snack differs abroad. It is for awareness: no calorie counting, food scores, diet plans or accounts. English only for now. Everything runs on the device, with no LLM.

This replaces the seven-phase plan. The work lives in GitHub issues, which still use the old phases until both maintainers agree to this page. Where things stand now is in [PROGRESS.md](PROGRESS.md).

## Why the plan changed (checked 22 December 2026)

- **Names:** of 107 names picked as common on labels, the app knew 54. It missed baking soda, MSG, TBHQ, glycerine and vanillin. The matcher searches only the older dataset's names, not the FSSAI names or sub-code names we already hold.
- **Ingredients:** on our typed-out packs, about 38% of named ingredients get an explanation (184 of 479, a rough count).
- **Photos:** 54% of nutrition numbers and 55% of additive codes are read correctly on the test photos. Larger PaddleOCR models did no better (#13).
- **Claims:** 16 are covered, including whole wheat against maida. "Baked" has no FSSAI rule, and "high protein" needs ICMR's daily amounts, so both always answer "cannot tell".
- **India vs abroad:** nine drafts read from pack photos. None is checked by a person yet.

## Order of work

Each step is one or more pull requests. Design and animation come last.

1. **Names (#4).** Match the FSSAI names, sub-code names and everyday names. *Built: 103 of the 107 are recognised. Monoglycerides, inulin, taurine and edible gum wait for a source that defines them.*
2. **One substance list (#4).** It replaces the two additive files and the word list, and adds uncoded ingredients such as flavourings, starches and oils. Unknown items are always listed, and a person can add their own note, kept on their device. An optional send button (#11) shows exactly what is sent. *Partly built: 98.7% of ingredients on the test packs are recognised, 58% with an explanation and the rest as everyday foods. The additive files and word list are still separate files behind one `explain()` step.*
3. **Tabs and results (#15).** Four tabs, and results in three sections. See below. *Built.*
4. **Reading (#3, #13).** Warn about blur and glare before reading, join several photos, ask "Did you mean Lecithin (322)?" for near matches, and highlight doubtful numbers. *Built: the blur and glare warning, marks on doubtful numbers, and "Did you mean". Done when scores beat today's and no guess is used without a Yes.*
5. **Claims (#8).** Add whole wheat, fruit juice, no preservatives, no artificial colours or flavours, natural, zero trans fat and high fibre. *Done when each quotes its rule and has tests for agrees, does not match and cannot tell.*
6. **Nutrition by portion (#5).** *Results now lead with the amount a person will eat, and each row is explained.* Still to do: add sourced facts per substance: FSSAI limits, daily intake, required warnings, restrictions elsewhere.
7. **Same snack abroad (#6, #17).** Written into the app by hand, 8 to 10 products, up to 4 differences each, no nutrient tables. *Done when 8 pairs are checked by a person against the packs. The section is built, with nine drafts.*
8. **Design, real phones and launch (#19).**

Parked: sugar quiz and posters (#12). The share picture (#10) and comparing two scans (#9) stay as they are until step 8.

## What goes where

- **Scan:** camera, barcode, photos, typing, and recent scans.
- **Explore:** search any ingredient or code, browse by job, lessons (#7).
- **Abroad:** the same snack in India and abroad. It needs no scan.
- **Two of your own scans:** "Compare with another pack" on the results.
- **Me:** saved scans, allergens and avoid list, added items, theme, privacy.
- **Results:** the three points most worth knowing, then Ingredients, Nutrition or Claims, one at a time. An ingredient opens in a bottom sheet on phones and a side panel on laptops.

## Rules

- **Blank beats wrong.** Missing or unreadable values stay `null`, never zero or a guess.
- **Suggest, never assume.** A near match raises no flags until the person says Yes. Codes are never corrected: 211 and 221 are both real.
- **Every claim has a source and date.** FSSAI documents first.
- **No harm scores.** We hold no sourced ones. "Worth knowing" always names its reason and source.
- **Hide halal results** until there is a proper source: 391 of the 588 older entries say "doubtful".
- **Daily amounts are for an average adult.** Say so, and never apply them to children. UK levels stay labelled as UK.
- **Claims:** "Label agrees", "Label does not match" or "Cannot tell from the label". Describe the label, never accuse a brand.
- **Comparisons state facts.** Each side names its country, variant and date. No winner, and never "cheaper" or "lower quality". Pairs nobody has checked are shown as drafts. The made-up pairs are gone.
- **Allergens:** never present "not found" as an all-clear. Say "check the pack".
- **Photos stay on the device** and are never stored.
- **Calm words.** No "toxic", "safe" or "dangerous".

## Open risks

- Every fact needs a person to check it. Start with the substances most common on packs, and mark the rest "Not yet checked".
- Rules and recipes change. Show the checked date and flag entries older than a year.
- To verify: the text of FSSAI's 2025 advisory on "100%" claims (its site was down), and what Open Food Facts' licence asks when its data is copied into ours.
- Hindi and regional labels are untested. Cheap phones are untested.
- Saved scans stay on the old address when the site moves. Export and import must come first.
- No tests cover the screens yet.

## Working on it

- One branch and pull request per piece of work, linked to its issue.
- Before stopping, push the work and update the issue's Progress section: done, decided, next.
- With Claude Code: the main model handles design, data formats, health wording and review. Haiku subagents handle small, well-specified tasks. They never approve a health fact or a brand comparison.
