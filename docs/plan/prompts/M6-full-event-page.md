# M6: Full event details page auto-select

**Epic:** E3 · **Depends on:** M3, M4

## Inputs
- Settings helpers (M3), selectors + matcher (M4), the selection routine from
  M5 if it exists (otherwise create it here in the shared form described in M5)

## Goal
Same behavior as the quick-create popup on the full event details page (opened
via the "Create" button or "More options"), for new events only.

## Steps
1. Detect the full event editor appearing, including SPA navigation to the
   event-edit route (DOM mutation + URL check such as `/r/eventedit`).
2. Skip existing events using `isExistingEventEditor` (Delete action present,
   existing event id in URL).
3. Reuse the shared selection routine with the full-page editor container.
4. Fixtures:
   - `tests/fixtures/event-edit-new.html`: new-event full page with calendar
     combobox/listbox.
   - `tests/fixtures/event-edit-existing.html`: existing-event full page.

## Acceptance criteria
- New event, enabled + match → preferred calendar selected.
- Disabled / empty name / no match → unchanged (no match: one warning).
- Existing event → unchanged.
- Selection logic shared with quick-create, not duplicated.
- No uncaught content-script errors.

## Verification command
```
npm test
```
E2E scenarios 7–9 in `docs/plan/verification.md`.

## Done when
`npm test` passes. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
