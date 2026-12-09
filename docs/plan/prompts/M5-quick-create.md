# M5: Quick-create popup auto-select

**Epic:** E3 · **Depends on:** M3, M4

## Inputs
- Settings helpers (M3), selectors + matcher (M4), harness (M2)

## Goal
When the switch is on and the quick-create popup (opened by clicking on the
calendar grid) appears, select the preferred calendar in its calendar dropdown.

## Steps
1. Create a reusable selection routine, e.g. `applyPreferredCalendar(container,
   settings)` in `src/content/content.js` (or a small
   `src/content/apply.js`), so M6 can reuse it:
   - If `!settings.enabled` or empty preferred name → return.
   - Find the picker in the container; if already showing the preferred
     calendar → mark done, return.
   - Open the dropdown if the options aren't rendered; wait briefly for the
     listbox (bounded retries, no infinite loops).
   - Find the matching option with the matcher; if none → `console.warn`
     once, leave default, mark done.
   - Click the option (real user-like click / pointer events) so Google
     Calendar's UI updates.
   - Mark the container as handled (e.g. a `data-gcd-applied` attribute) so it
     is applied once and a later manual change by the user is not overridden.
2. Detect the quick-create dialog appearing (MutationObserver on
   `document.body`, debounced) and run the routine on it with current
   settings.
3. Fixture `tests/fixtures/quick-create.html`: grid + dialog with title input
   and calendar combobox/listbox (options e.g. "Weng", "Work", "Family"),
   default selected "Weng". Use ARIA roles/labels like the real UI.

## Acceptance criteria
- Enabled + match → preferred calendar selected in quick-create.
- Disabled or empty name → unchanged.
- No match → unchanged, one `console.warn`.
- User changes calendar after auto-select → their choice kept.
- No uncaught content-script errors.

## Verification command
```
npm test
```
E2E scenarios 3–6 in `docs/plan/verification.md`.

## Done when
`npm test` passes. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
