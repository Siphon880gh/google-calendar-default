# M10: "@time" token parser

**Epic:** E5 · **Depends on:** M4

## Inputs
- `docs/plan/epics-milestones.md` → "E5: Feature rules and assumptions"
- Harness from M2; module conventions from M4

## Goal
A pure function that decides whether an event title contains an "@" time token.

## Steps
1. Create `src/content/time-token.js` exporting `hasTimeToken(title)`.
   Suggested pattern (adjust if tests require):
   ```js
   /(?:^|[^\p{L}\p{N}_])@(?:1[0-2]|[1-9])(?::[0-5]\d)?\s?[ap]m\b/iu
   ```
   - `@` not immediately preceded by a letter, digit or underscore (so
     `me@12pm` and emails don't match).
   - Hour 1–12; optional `:MM` with MM 00–59; optional single space before
     `am`/`pm`; `am`/`pm` case-insensitive.
2. Return `false` for non-string, empty or null titles.
3. Add `tests/unit/time-token.test.js` with `node --test`.
4. Do not modify titles or times anywhere. The token only triggers
   notifications (assumption in the E5 rules).

## Acceptance criteria
- True: `@12pm`, `@9am`, `@12:30pm`, `@3:15 pm`, `@9AM`, `@3:15 Pm`,
  `Lunch @12pm with Sam`, `Call @9am`, `A @9am B @3pm`.
- False: `Lunch`, `@`, `@pm`, `@25pm`, `@0pm`, `@12:75pm`, `me@12pm`,
  `email@domain.com`, `""`, `null`, `undefined`.

## Verification command
```
npm test
```

## Done when
`npm test` passes including the token tests. Small commits, no co-author lines,
no push. Update `docs/plan/status.md`.
