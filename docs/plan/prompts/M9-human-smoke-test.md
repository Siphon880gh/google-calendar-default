# M9: Human checkpoint: smoke test on real Google Calendar

**Epic:** E4 · **Depends on:** M8 · **HUMAN REQUIRED**

## Why a human
Automated tests run against local fixtures. Only a signed-in session on the
real calendar.google.com can confirm the extension works with Google's real,
obfuscated DOM.

## What the agent does
1. Confirm `npm test` passes and M1–M8 and M10–M12 are `done`.
2. Set M9 to `needs_human` in `docs/plan/status.md` and commit that update.
3. Stop and give Weng the checklist below, plus load instructions:
   `chrome://extensions` → Developer mode → Load unpacked → select
   `/Users/wengffung/dev/web/ce/gcaldefault/extension` (the folder with
   `manifest.json`; the repo root also holds node_modules, which Chrome rejects).

## Checklist for Weng (signed in to calendar.google.com)
- [ ] Popup saves the preferred calendar name and the on/off switch.
- [ ] Quick-create (click on grid): new event gets the preferred calendar.
- [ ] Full event page ("Create" / "More options"): new event gets the preferred calendar.
- [ ] Switch off: Google's normal default calendar.
- [ ] Unknown calendar name: Google's normal default calendar.
- [ ] Editing an existing event: its calendar is not changed.
- [ ] New event on the full page titled with "@12pm": "1 hour before" and "5 minutes before" notifications are added; title and start time unchanged.
- [ ] Existing event renamed to include "@9am": both notifications are added.
- [ ] Save from quick-create with "@12pm", then open the event for editing: both notifications are added.
- [ ] Notifications already present: no duplicates.

## If something fails
Fix selectors only in `extension/src/content/selectors.js`, update fixtures to mirror the
real markup, rerun `npm test`, commit, and ask Weng to re-check.

## Finish up (only when Weng asks)
Push the current branch directly to `main` on the remote. No pull request.
