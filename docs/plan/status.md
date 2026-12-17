# Status Tracker

The loop prompt ([loop.md](loop.md)) reads and updates this file every pass.

Status values: `todo`, `in_progress`, `done`, `needs_human`, `failed` (failed =
4 implementation attempts without passing verification).

A node is **unblocked** when every node it depends on is `done`.

| Node | Milestone | Depends on | Status | Attempts (max 4) | Commits | Notes |
|------|-----------|------------|--------|------------------|---------|-------|
| M1 | Extension scaffold & manifest | none | done | 0 | 80e8aac, 4588d74 | Extension lives in extension/ so Load unpacked skips node_modules |
| M2 | Automated verification harness | M1 | done | 1 | a0b95dd, d97d20c | Extension id via no-op service worker; one fail: node --test needed a glob |
| M3 | Popup: name input, on/off switch, storage | M2 | done | 0 | 7b2ced9, 84e8b28 |  |
| M4 | Selectors module & name matching | M2 | done | 0 | e00c124, 7edde0f |  |
| M5 | Quick-create popup auto-select | M3, M4 | done | 0 | 5cbe919, 232ad08, 519e429 |  |
| M6 | Full event details page auto-select | M3, M4 | done | 0 | f1ba08d, 3237ea6 |  |
| M7 | Robustness & live settings changes | M5, M6 | done | 0 | ace13cc, 74fee7d |  |
| M10 | "@time" token parser | M4 | done | 0 | d82c4a7 | E5; also accepts a leading zero hour like @09am |
| M11 | Add "1 hour before" + "5 minutes before" without duplicates | M10 | done | 0 | 0355e3e, 481ff81, 0c9f089, ca4e20f | E5; routine tested by loading content modules into the fixture page |
| M12 | Trigger on title create/rename (full event details page) | M7, M11 | done | 0 | 4324a96, cedabea | E5 |
| M8 | README | M7, M12 | done | 0 | 8383fbc, 807b4ee, b5f751f | Screenshots from fixtures via npm run screenshots; REPO_NAME = google-calendar-default |
| M9 | Human smoke test on real calendar.google.com | M8 | needs_human | 0 |  | Human checkpoint: load extension/ unpacked and run the checklist below |
| M13 | Popup "It's not working?" help + no-such-calendar warning | M3, M7 | done | 0 |  | E6. M9 failed on the real site: quick-create has no "Calendar" dropdown; live-DOM fix pending |
| M14 | Live-DOM fixes: quick-create collapsed calendar row; real `<ul>/<li>` notification rows | M13 | done | 0 | 6b48ebc, 8e94fd4, ff8c333 | Verified live via AppleScript in Google Chrome (manual steps for quick-create → PERSONAL). Committed code not yet re-checked live |
| M15 | Configurable @time notifications (popup list, defaults 1 hour + 10 minutes) | M11, M14 | done | 0 | 78e29ab, 524287d, c90ed75 | Stored as `atTimeNotifications` in chrome.storage.local; missing key = defaults |
| M16 | @time sync on existing events: detect existing notifications, keep configured ones, remove the rest (email left alone) | M15 | done | 0 |  | Real existing-event DOM NOT inspected (no event-edit tab was open); built on best understanding: waits for rows to settle, reads inputs, then aria-label, then text. Needs a live check by Weng |
| M17 | All-day @time notifications (days before at a clock time), sync on title blur, form lock | M16 | done | 0 |  | Real all-day rows inspected live (read-only). Typing a non-half-hour time (10:50am) into "Time of day", and 0 days, are NOT verified live: needs Weng's check |
| M18 | Title time style option: TIME (plain time, default) or @TIME (not recommended) | M17 | done | 0 |  | Stored as `timeTokenStyle`; missing key = "time". TIME mode: the plain time must be at the start of the title (Weng's Dec 11 change, now committed); a leading `@` is also accepted. @TIME mode unchanged |

## Human checkpoint checklist (M9)

Weng checks these on the real calendar.google.com, signed in, with the unpacked
extension loaded in Chrome:

- [ ] Popup saves the preferred calendar name and the on/off switch.
- [ ] Quick-create (click on grid): new event gets the preferred calendar.
- [ ] Full event page ("Create" / "More options"): new event gets the preferred calendar.
- [ ] Switch off: Google's normal default calendar.
- [ ] Unknown calendar name: Google's normal default calendar.
- [ ] Editing an existing event: its calendar is not changed.
- [ ] New event on the full page titled with "@12pm": "1 hour before" and "10 minutes before" notifications are added (or whatever the popup's @time list says); title and start time unchanged.
- [ ] Existing event renamed to include "@9am": both notifications are added.
- [ ] Save from quick-create with "@12pm", then open the event for editing: both notifications are added.
- [ ] Open an existing event whose title has an @time token and that already has the configured notifications: nothing is added twice, and any other popup notification is removed (email ones stay).

## Attempt log

Append one line per failed attempt: `YYYY-MM-DD HH:MM PT | node | attempt n/4 | what failed`.

2026-12-09 01:40 PT | M2 | attempt 1/4 | node --test with a bare directory path found no tests; switched to a glob
