# Ingrii plan

Ingrii helps anyone in India understand a food label: what the ingredients and codes mean, what the nutrition table says, and how the same brand differs abroad. It is for awareness. It does not count calories, score foods, plan diets or need an account. English only.

The work lives in GitHub issues: one per phase (`phase` label) and one per feature (`feature` label). This page holds the rules and the order. Where things stand now is in [PROGRESS.md](PROGRESS.md).

## Phases

1. Scan test (#13): measure how well real labels can be read, then choose the reader.
2. Label logic (#14): sourced additives (#4) and nutrition facts (#5).
3. Website (#15): the new results inside the existing app.
4. Lessons (#16): learn to read a label (#7).
5. India vs abroad (#17): checked product pairs (#6).
6. Extras (#18): claim check (#8), compare packs (#9), share (#10), send us a pack (#11).
7. Public launch (#19).

Parked: sugar quiz and posters (#12).

## Rules

- **Keep the existing app.** New work goes into `web/` (React, Vite). No rewrite.
- **Reading is copying.** Whatever reads a photo only copies printed text. Explanations, maths and comparisons come from our own code and data.
- **Blank beats wrong.** Unreadable or missing values stay `null` and show as "not listed", never zero or a guess.
- **Every claim has a source and date.** Additive data is based on foods sold in India: FSSAI documents first, then what Indian packs print. Format: `web/src/data/india.ts`. It builds on the proposal in #2.
- **Photos stay on the phone.** Sending them to an AI service would change a promise the app makes, so it needs agreement from both maintainers first (#13).
- **Comparisons state facts.** Say what differs between packs. Never "cheaper" or "lower quality", which a label cannot prove. Show matches too.
- **Calm words.** No "toxic", "safe" or "dangerous".

## Working on it

- One chat or sitting per phase, or per feature when a phase is big. Start by reading this page, the phase issue and its linked features.
- One branch and pull request per piece of work, linked to its issue.
- Before stopping, push the work and update the issue's Progress section: done, decided, next.
- With Claude Code: the main model handles design, data formats, health wording and review. Haiku subagents handle small, well-specified tasks. They never approve a health fact or a brand comparison.
