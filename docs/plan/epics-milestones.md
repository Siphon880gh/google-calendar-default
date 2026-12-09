# Google Calendar Default: Epics and Milestones

Chrome extension (Manifest V3) MVP. When it is on, creating a new event in
Google Calendar on the web (calendar.google.com) pre-selects the calendar whose
name the user typed in the extension popup. Both the quick-create popup and the
full event details page are covered.

Second feature, "@time" notifications (Epic E5): when the user creates or
renames an event and the title contains an "@" time token such as "@12pm", the
extension uses Google Calendar's "Add notification" to add two notifications:
1 hour before and 5 minutes before.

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
| E5 | "@time" notifications | M10, M11, M12 |
| E6 | Popup help & "no such calendar" warning (added 2026-12-09) | M13 |

## Dependency graph (summary)

```
M1 ──► M2 ──► M3 ──┐
        │           ├──► M5 ──► M7 ──┐
        └────► M4 ──► M6 ──┘         ├──► M8 ──► M9 (human checkpoint)
                │                     │
                └──► M10 ──► M11 ──► M12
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

## E5: "@time" notifications

### Feature rules and assumptions

- **Trigger:** the event title contains an "@" time token: `@` immediately
  followed by an hour (1–12), an optional `:MM` (00–59), an optional space, and
  `am`/`pm` (any case). Examples: `@12pm`, `@9am`, `@12:30pm`, `@3:15 pm`,
  `@9AM`. Not tokens: `@` alone, `@25pm`, `@12:75pm`, `me@12pm` (letter or digit
  right before `@`), `email@domain.com`.
- **Assumption:** the "@time" token only triggers the notifications. It does **not** change the event's start time, and it is
  **not** stripped from the title.
- **Action:** add two notifications through Google Calendar's "Add
  notification" control: **1 hour before** and **5 minutes before** (type
  "Notification", not email).
- **No duplicates:** if a "1 hour before" (or equivalent "60 minutes before")
  notification already exists, don't add it again; same for "5 minutes before".
  If the user removes one later while the token is still in the title, the
  extension does not re-add it during that editing session (it acts once per
  editor session per token presence). Removing the token from the title does
  not remove notifications.
- **Covers:** creating a new event, and editing an existing event's title, on
  the **full event details page**.
- **Quick-create popup path (decision):** the quick-create popup has no
  notification controls, so notifications are added on the full event details
  page. When the user goes from quick-create to "More options", the details
  page opens with the title carried over, and the extension adds the
  notifications there. If the user saves directly from quick-create with a
  token in the title, nothing is added; the notifications are added the next
  time that event is opened for editing on the details page (because the title
  still contains the token). The extension never opens or saves events on its
  own.
- **On/off switch (assumption):** the popup's existing on/off switch controls
  both features, so there is no second switch. Confirm with Weng if wanted
  separately.
- When the token is typed and the user then saves, the notifications are
  already in the form, so they are saved with the event.

### M10: "@time" token parser (unit-tested)

Acceptance criteria:
- `src/content/time-token.js` exports a pure `hasTimeToken(title)` returning
  true/false per the trigger rules above. No DOM, no side effects.
- Unit tests (`node --test`) cover: `@12pm`, `@9am`, `@12:30pm`, `@3:15 pm`,
  uppercase/mixed case (`@9AM`, `@3:15 Pm`), token in the middle/end of a
  title, leading/trailing whitespace, multiple tokens, no `@`, `@` alone,
  invalid hour/minutes, `me@12pm`, email addresses, empty/null title.

### M11: Notification controls: add "1 hour before" and "5 minutes before" without duplicates

Acceptance criteria:
- `src/content/selectors.js` gains helpers for the full event details page
  notifications area: the title input, the "Add notification" control, existing
  notification rows, and within a new row the type, amount and unit
  dropdowns/inputs. ARIA roles/labels and visible text only.
- `src/content/notifications.js` provides
  `ensureAtTimeNotifications(editor)`: reads existing notifications, and for
  each of {1 hour before, 5 minutes before} that is missing, clicks "Add
  notification" and sets the new row to Notification / amount / unit the way a
  user would.
- Equivalent phrasing is recognized as a duplicate ("1 hour before" ==
  "60 minutes before").
- Fixture `tests/fixtures/event-edit-notifications.html` (new and existing
  event variants, or query-param switches) mimics the title input and the
  notifications section with "Add notification".
- E2E: none present → both added; one present → only the missing one added;
  both present → nothing added and no extra "Add notification" clicks;
  called twice → still exactly one of each.

### M12: Trigger on title create/rename (full event details page)

Acceptance criteria:
- On the full event details page, for new and existing events, when the title
  contains an "@" time token (present on open, or typed/pasted by the user),
  and the popup switch is on, `ensureAtTimeNotifications` runs.
- Reacts to title `input` events (debounced) and to the editor opening; uses
  the shared observer from M7 rather than adding polling.
- Title, start time and other fields are never modified by this feature.
- Quick-create popup: no notification action there (documented path above).
- Switch off → nothing added.
- E2E: new event, type "Lunch @12pm" → both notifications; existing event,
  rename to include "@9am" → both notifications; title without token → none;
  switch off → none; title text and start time unchanged.

## E4: Documentation & real-world sign-off

### M8: README

Acceptance criteria: `README.md` exists and follows Weng's format:
1. Opens with the author line: `By Weng (Weng Fei Fung)` followed by the badges
   (Last Commit shield, GitHub, LinkedIn, YouTube). `REPO_NAME` is
   `google-calendar-default` (origin: Siphon880gh/google-calendar-default).
2. Short description of the app.
3. Detailed sections, including screenshots (popup with name + switch, the
   quick-create popup and full event page showing the preferred calendar
   selected, and the full event page with "@12pm" in the title and the two
   notifications added; captured from fixtures via Playwright is acceptable,
   labelled as such): Features (default calendar and "@time" notifications),
   Install (load unpacked), Usage, How it works, Development & testing
   (`npm test`), Limitations.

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
- New event on the full page titled with "@12pm" → "1 hour before" and
  "5 minutes before" notifications added; title and start time unchanged.
- Existing event renamed to include "@9am" → both notifications added.
- Saving from quick-create with "@12pm", then opening the event for edit →
  both notifications added.
- Notifications already present → no duplicates.

If the real DOM differs from fixtures, the fix goes only in
`src/content/selectors.js` (and fixtures are updated to mirror reality).

## E6: Popup help & "no such calendar" warning (added 2026-12-09)

Requested by Weng after the M9 real-site smoke test failed (the real quick-create
dialog has no "Calendar"-labelled dropdown).

### M13: "It's not working?" help panel and no-such-calendar warning

- Popup: an "It's not working?" link toggles an inline troubleshooting panel
  (Load unpacked → `extension` folder; reload the extension then refresh the
  Calendar tab; switch on; name exactly as in the sidebar; calendar.google.com,
  new events only; @time notifications on the full event details page).
- Content script: reads calendar names from the left sidebar ("My calendars",
  "Other calendars") via `selectors.js` and saves `knownCalendars` +
  `knownCalendarsUpdatedAt` to `chrome.storage.local` when they change.
- Popup: compares the typed name (matcher normalization). No match →
  `No calendar named "X" found.` + list found. Not seen yet →
  "Open Google Calendar once so the extension can see your calendars."
- Auto-select failure on the page keeps the console warning and saves
  `lastError` ({ type: "no-such-calendar", name, calendars, at }); a success
  clears it. The popup shows a recent `lastError` for the current name.
- Sidebar selectors are a best guess until the live-DOM pass.
