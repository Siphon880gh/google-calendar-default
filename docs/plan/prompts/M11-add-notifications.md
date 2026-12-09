# M11: Add "1 hour before" and "5 minutes before" notifications without duplicates

**Epic:** E5 · **Depends on:** M10

## Inputs
- `docs/plan/epics-milestones.md` → E5 rules
- `docs/plan/verification.md` → E5 fixtures and scenarios 12–14
- `src/content/selectors.js` (M4)

## Goal
On the full event details page, use Google Calendar's "Add notification" to
ensure two notifications exist: 1 hour before and 5 minutes before. No
duplicates. This milestone builds the routine; M12 decides when to call it.

## Steps
1. Extend `src/content/selectors.js` (still the only selector module) with:
   - `findNotificationsSection(editor)`
   - `getNotificationRows(editor)`: existing notification rows.
   - `readNotificationRow(row)`: `{ type: "notification" | "email" | ..., minutesBefore: number | null }`
     derived from visible text / accessible names ("5 minutes before",
     "1 hour before", ...; hours ×60, days ×1440, weeks ×10080).
   - `findAddNotificationButton(editor)`: control whose accessible name or text
     is "Add notification".
   - Within a newly added row: type, amount and unit controls.
   - ARIA roles/labels and visible text only.
2. Create `src/content/notifications.js`:
   - `TARGET_NOTIFICATIONS = [60, 5]` (minutes before).
   - `missingTargets(existingRows)`: pure; returns which targets are missing,
     treating only type "Notification" rows (not email) as satisfying a target.
   - `ensureAtTimeNotifications(editor)`: for each missing target, click "Add
     notification", wait (bounded) for the new row, set type Notification,
     amount and unit (e.g. 1 / hours, 5 / minutes) like a user would, and
     verify the row now reads correctly. Bounded retries; never loop forever;
     warn once on failure.
3. Fixture `tests/fixtures/event-edit-notifications.html` as described in
   `verification.md`, with query params for existing-event mode and pre-seeded
   notifications.
4. Unit tests for `missingTargets` / row parsing
   (`tests/unit/notification-parse.test.js`).
5. E2E tests for scenarios 12–14.

## Acceptance criteria
- None present → both added.
- One present → only the missing one added.
- Both present (including "60 minutes before" as 1 hour) → nothing added, no
  extra "Add notification" click.
- Running twice → still exactly one of each.
- Email-type rows don't count as satisfying a target.

## Verification command
```
npm test
```

## Done when
`npm test` passes. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
