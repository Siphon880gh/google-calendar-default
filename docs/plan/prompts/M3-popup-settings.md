# M3: Popup: calendar-name input, on/off switch, storage

**Epic:** E2 · **Depends on:** M2

## Inputs
- `src/popup/*`, `src/shared/settings.js` from M1
- Harness from M2

## Goal
The popup lets the user type the preferred calendar's name and turn the feature
on or off. Both are saved in `chrome.storage.local`.

## Steps
1. In `src/shared/settings.js` define keys and defaults:
   `preferredCalendarName: ""`, `enabled: false`; plus `getSettings()`,
   `saveSettings(partial)`, and an `onSettingsChanged(cb)` wrapper around
   `chrome.storage.onChanged`. Use it from the popup and (later) the content
   script.
2. Popup UI (`popup.html`/`popup.css`/`popup.js`):
   - Title "Google Calendar Default".
   - Labeled text input "Preferred calendar name".
   - On/off switch with an accessible label (checkbox with `role="switch"` or
     a styled checkbox).
   - Small status text showing saved state is optional; keep it minimal.
3. Load saved values on open; save on `input`/`change`.

## Acceptance criteria
- Both controls present and labeled.
- Values persist in `chrome.storage.local` and are restored after reopening.
- Defaults: disabled, empty name.

## Verification command
```
npm test
```
Add an E2E test: open `chrome-extension://<id>/src/popup/popup.html`, type a
name, flip the switch, reload, assert both values persisted. Add a unit test for
settings defaults with a stubbed `chrome.storage`.

## Done when
`npm test` passes including the new tests. Small commits, no co-author lines,
no push. Update `docs/plan/status.md`.
