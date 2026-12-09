# M12: Trigger on title create/rename (full event details page)

**Epic:** E5 · **Depends on:** M7, M11

## Inputs
- `src/content/time-token.js` (M10), `src/content/notifications.js` (M11)
- Shared observer and settings cache (M7), settings helpers (M3)

## Goal
When the user creates a new event or renames an existing event on the full
event details page and the title contains an "@" time token, add the two
notifications.

## Steps
1. Find the title input on the full event details page via `selectors.js`
   (accessible name like "Add title" / "Title").
2. Check the title when the editor opens (token may already be present, e.g.
   carried over from quick-create via "More options", or an existing event
   opened for editing) and on `input` events (debounced, e.g. 300 ms). Hook
   into the shared observer from M7 for editor open/close; no polling.
3. If `hasTimeToken(title)` and the popup switch is on → call
   `ensureAtTimeNotifications(editor)`.
4. Act once per editor session while the token is present: if the user deletes
   one of the added notifications afterwards, don't re-add it. Reset when the
   editor closes or the token disappears and reappears.
5. Never modify the title, start time or other fields. Removing the token does
   not remove notifications.
6. Quick-create popup: do nothing for notifications (no notification controls
   there). Documented path: notifications are added on the full details page,
   either via "More options" or the next time the event is opened for editing.
7. E2E tests for scenarios 15–18 in `verification.md`.

## Acceptance criteria
- New event, type "Lunch @12pm" → both notifications added.
- Existing event, rename to include "@9am" → both notifications added.
- Title without token → none. Switch off → none.
- Title text and start time unchanged.
- Quick-create with a token → no notification action.
- No duplicates; no uncaught content-script errors.

## Verification command
```
npm test
```

## Done when
`npm test` passes. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
