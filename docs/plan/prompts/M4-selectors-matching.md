# M4: Selectors module & calendar-name matching

**Epic:** E3 · **Depends on:** M2

## Inputs
- `src/content/selectors.js`, `src/content/matcher.js` placeholders from M1
- `docs/plan/verification.md` (selector strategy)

## Goal
Build the shared foundation for both event UIs: one selectors module and a pure
name matcher with unit tests. No selection behavior yet.

## Steps
1. `src/content/matcher.js` (pure, no DOM dependency beyond option text input):
   - `normalizeName(s)`: trim, collapse internal whitespace, lowercase.
   - `findMatchingOption(preferredName, options)`: `options` is a list of
     `{ element, text }`; returns the first whose normalized text equals the
     normalized preferred name, else `null`. Empty preferred name → `null`.
     Whole-name match only (no substring matching).
2. `src/content/selectors.js` (the ONLY module with DOM selectors):
   - `findQuickCreateDialog(root)`: visible `role="dialog"` that contains an
     event title input and a calendar picker.
   - `findFullEventEditor(root)`: full event details page container (e.g. the
     event-edit route's main form) containing a calendar picker.
   - `findCalendarPicker(container)`: the calendar combobox
     (`[role="combobox"]` / button with `aria-haspopup="listbox"` whose
     accessible name mentions "calendar", or labelled "Calendar").
   - `getCalendarOptions(pickerOrDoc)`: `role="option"` items in the related
     `role="listbox"`.
   - `getSelectedCalendarText(picker)`.
   - `isExistingEventEditor(doc, location)`: heuristics such as a Delete
     action being present or an existing event id in the URL.
   - Prefer ARIA roles, aria-labels and visible text; avoid Google class names.
3. Make content-script files work together without a bundler: use plain
   scripts listed in manifest order sharing a namespace object (e.g.
   `globalThis.GCD = {}`), or ES modules if loaded accordingly. Pick one simple
   approach and document it in a comment.

## Acceptance criteria
- All DOM selectors live in `selectors.js`.
- Matcher behaves as specified; unit tests cover exact, case, whitespace, no
  match, empty preferred, duplicates (first wins), substring (no match).

## Verification command
```
npm test
```

## Done when
`npm test` passes including matcher unit tests. Small commits, no co-author
lines, no push. Update `docs/plan/status.md`.
