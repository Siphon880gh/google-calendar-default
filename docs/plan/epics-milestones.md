# Google Calendar Default: Epics and Milestones

Chrome extension (Manifest V3) MVP. When it is on, creating a new event in
Google Calendar on the web (calendar.google.com) pre-selects the calendar whose
name the user typed in the extension popup. Both the quick-create popup and the
full event details page are covered.

Scope is deliberately tight: no extra features (no per-calendar rules, no sync,
no options page, no default duration/reminders/colors). Plain JavaScript, no
framework. Dev-only test packages are allowed, pinned when first added and never
bumped afterwards.

## Epic overview

| Epic | Title | Milestones |
|------|-------|------------|
| E1 | Project scaffold & automated verification harness | M1, M2 |
| E2 | Popup UI & settings storage | M3 |
| E3 | Default calendar selection (content script) | M4, M5, M6, M7 |
| E4 | Documentation & real-world sign-off | M8, M9 |

## Dependency graph (summary)

```
M1 ──► M2 ──► M3 ──┐
        │           ├──► M5 ──► M7 ──► M8 ──► M9 (human checkpoint)
        └────► M4 ──► M6 ──┘
```

Full DAG, node prompts and verification commands: [graph.md](graph.md).
How each check works: [verification.md](verification.md).
Progress tracking: [status.md](status.md).

---

## E1: Project scaffold & automated verification harness

### M1: Extension scaffold & manifest

Create the Manifest V3 skeleton that loads unpacked in Chromium.

Planned layout (final file names may vary slightly; keep selectors in one module):

```
manifest.json
src/popup/popup.html, popup.css, popup.js
src/content/content.js        # entry, observer, orchestration
src/content/selectors.js      # the ONLY place with DOM selectors
src/content/matcher.js        # pure calendar-name matching
src/shared/settings.js        # storage keys, defaults, get/set helpers
icons/ (optional, simple placeholder)
```

Acceptance criteria:
- `manifest.json` is valid JSON with `"manifest_version": 3`, name
  "Google Calendar Default", a version, `permissions: ["storage"]`, an
  `action.default_popup`, and a content script for `https://calendar.google.com/*`.
- No `host_permissions` beyond what is needed for calendar.google.com content
  scripts.
- All referenced files exist (popup html, content script).
- Loads as an unpacked extension in Playwright's Chromium without manifest errors.

### M2: Automated verification harness

Set up `npm test` as the single auto-verification command, using dev-only
packages pinned at current stable versions when first added.

Acceptance criteria:
- `package.json` exists with `"private": true` and scripts `test`, `test:unit`,
  `test:e2e`, `check:manifest`.
- `npm run check:manifest` validates `manifest.json` (MV3, required keys,
  referenced files exist, content-script match covers calendar.google.com).
- Unit tests run with the built-in `node --test` runner.
- E2E tests use Playwright with Chromium, loading the unpacked extension via a
  persistent context, and serve local HTML fixtures under the
  `https://calendar.google.com/*` origin through request interception (no
  network, no Google sign-in).
- A minimal fixture and a smoke E2E test prove the extension loads.
- `npm test` = manifest check + unit + e2e, exits 0 on the scaffold.

## E2: Popup UI & settings storage

### M3: Popup: calendar-name input, on/off switch, storage

Acceptance criteria:
- The popup has a labeled text input for the preferred calendar name and an
  on/off switch (checkbox styled as a switch or `role="switch"`), both with
  accessible labels.
- Values persist in `chrome.storage.local` under documented keys (e.g.
  `preferredCalendarName: string`, `enabled: boolean`). Defaults: `enabled:
  false`, `preferredCalendarName: ""`.
- Changes save automatically (on input/change) and are restored when the popup
  is reopened.
- Settings helpers live in one shared module used by both popup and content
  script, and react to `chrome.storage.onChanged`.
- E2E: open the popup page in the extension, type a name, flip the switch,
  reload the popup, and assert the values persisted.

## E3: Default calendar selection (content script)

### M4: Selectors module & calendar-name matching (unit-tested)

Acceptance criteria:
- `src/content/selectors.js` is the only module containing DOM selectors. It
  prefers ARIA roles, `aria-label`/`aria-labelledby`, and visible text over
  Google's obfuscated class names, and exposes helpers to locate: the
  quick-create dialog, the full event editor, and the calendar picker
  (combobox/listbox) and its options inside each.
- `src/content/matcher.js` is pure: normalizes names (trim, collapse
  whitespace, case-insensitive) and returns the matching calendar option, or
  `null` when there is no match or the preferred name is empty.
- Unit tests cover: exact match, case differences, surrounding/extra
  whitespace, no match, empty preferred name, duplicate names (first wins),
  and partial names (no match: matching is on the whole name, not substrings).

### M5: Quick-create popup: auto-select preferred calendar

Acceptance criteria:
- When the switch is on, a preferred name is set, and the quick-create popup
  (from clicking on the calendar grid) appears, the content script selects the
  preferred calendar in that popup's calendar dropdown.
- Selection is done the way a user would: open the dropdown if needed, then
  click the matching option (dispatching the events Google Calendar listens
  for), so the UI state actually changes.
- If the switch is off, the preferred name is empty, or no calendar matches:
  leave the default alone. No match logs a single `console.warn`.
- Applies once per opened quick-create popup; never re-selects after the user
  manually changes the calendar in the same popup.
- E2E on the quick-create fixture: enabled + match → preferred calendar
  selected; disabled → unchanged; no match → unchanged + warning.

### M6: Full event details page: auto-select preferred calendar

Acceptance criteria:
- Same behavior as M5 on the full event details page (opened via the "Create"
  button or "More options"), including SPA navigation to the event-edit route
  (detected via DOM changes / URL, without full page reloads).
- Only new events: if the editor is editing an existing event (e.g. URL has an
  existing event id, or a Delete action is present), do nothing.
- Shares the selection routine with M5 (no duplicated logic).
- E2E on the full-event-page fixture: enabled + match → selected; disabled →
  unchanged; no match → unchanged; existing-event editor → unchanged.

### M7: Robustness & settings changes

Acceptance criteria:
- A single `MutationObserver` (debounced) on `document.body` detects both UIs
  appearing and disappearing; no polling loops.
- Toggling the switch or changing the name in the popup takes effect in open
  Google Calendar tabs without reloading them.
- No uncaught errors in the page console from the content script in any fixture
  scenario (asserted in E2E).
- E2E: storage changed while a fixture page is open → next new-event UI uses the
  new settings.

## E4: Documentation & real-world sign-off

### M8: README

Acceptance criteria: `README.md` exists and follows Weng's format:
1. Opens with the author line: `By Weng (Weng Fei Fung)` followed by the badges
   (Last Commit shield, GitHub, LinkedIn, YouTube). `REPO_NAME` stays a
   placeholder until a GitHub remote exists.
2. Short description of the app.
3. Detailed sections, including screenshots (popup with name + switch, the
   quick-create popup and full event page showing the preferred calendar
   selected; captured from fixtures via Playwright is acceptable, labelled as
   such): Features, Install (load unpacked), Usage, How it works, Development &
   testing (`npm test`), Limitations.

### M9: Human checkpoint: smoke test on real Google Calendar (HUMAN)

Not auto-verifiable. Weng loads the unpacked extension in Chrome, signs in to
calendar.google.com, and checks both flows with the real (obfuscated) DOM.

Acceptance criteria (checked by Weng):
- Popup saves the calendar name and switch.
- New event via grid click (quick-create): preferred calendar is selected.
- New event via "Create" button / "More options" (full page): preferred
  calendar is selected.
- Switch off → Google's normal default calendar.
- Unknown name → Google's normal default calendar.
- Editing an existing event → its calendar is not changed.

If the real DOM differs from fixtures, the fix goes only in
`src/content/selectors.js` (and fixtures are updated to mirror reality).
