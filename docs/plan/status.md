# Status Tracker

The loop prompt ([loop.md](loop.md)) reads and updates this file every pass.

Status values: `todo`, `in_progress`, `done`, `needs_human`, `failed` (failed =
4 implementation attempts without passing verification).

A node is **unblocked** when every node it depends on is `done`.

| Node | Milestone | Depends on | Status | Attempts (max 4) | Commits | Notes |
|------|-----------|------------|--------|------------------|---------|-------|
| M1 | Extension scaffold & manifest | none | todo | 0 | | |
| M2 | Automated verification harness | M1 | todo | 0 | | |
| M3 | Popup: name input, on/off switch, storage | M2 | todo | 0 | | |
| M4 | Selectors module & name matching | M2 | todo | 0 | | |
| M5 | Quick-create popup auto-select | M3, M4 | todo | 0 | | |
| M6 | Full event details page auto-select | M3, M4 | todo | 0 | | |
| M7 | Robustness & live settings changes | M5, M6 | todo | 0 | | |
| M8 | README | M7 | todo | 0 | | |
| M9 | Human smoke test on real calendar.google.com | M8 | todo | 0 | | Human checkpoint |

## Human checkpoint checklist (M9)

Weng checks these on the real calendar.google.com, signed in, with the unpacked
extension loaded in Chrome:

- [ ] Popup saves the preferred calendar name and the on/off switch.
- [ ] Quick-create (click on grid): new event gets the preferred calendar.
- [ ] Full event page ("Create" / "More options"): new event gets the preferred calendar.
- [ ] Switch off: Google's normal default calendar.
- [ ] Unknown calendar name: Google's normal default calendar.
- [ ] Editing an existing event: its calendar is not changed.

## Attempt log

Append one line per failed attempt: `YYYY-MM-DD HH:MM PT | node | attempt n/4 | what failed`.

