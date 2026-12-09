# Auto Verification Design

Goal: every milestone except the final human smoke test (M9) can be verified
without a human. One command, `npm test`, runs everything.

Environment on Weng's Mac (checked 2026-12-09): Node v22.22.2, npm 10.9.7,
Google Chrome and Google Chrome Dev installed. Node 22 ships the built-in
`node --test` runner, so unit tests need no extra package.

## The single command

```
npm test
```

Runs, in order (fails fast):

1. `npm run check:manifest`: manifest validation
2. `npm run test:unit`: `node --test tests/unit`
3. `npm run test:e2e`: `playwright test` (Chromium with the unpacked extension)

## Dev-only packages

- `@playwright/test`: pinned to the current stable version when M2 first adds
  it (1.65.2 was current on 2026-12-09). Never bump afterwards unless Weng asks.
- Use Playwright's bundled Chromium (`npx playwright install chromium`, first
  time only), because branded Google Chrome restricts `--load-extension` in
  automated sessions. Extensions also require a persistent context and headed
  mode or the new headless mode (`channel: "chromium"`).
- No runtime (extension) dependencies and no framework.

## 1. Manifest validation (`scripts/check-manifest.mjs`)

Plain Node script, no dependencies. Checks:
- `manifest.json` parses as JSON.
- `manifest_version === 3`; `name === "Google Calendar Default"`; `version`
  present.
- `permissions` includes `"storage"`.
- `action.default_popup` exists and the file exists on disk.
- At least one `content_scripts` entry whose `matches` includes
  `https://calendar.google.com/*`, and every referenced JS/CSS file exists.
- No unexpected broad host permissions (e.g. `<all_urls>`).

## 2. Unit tests (`node --test tests/unit`)

Pure logic, no browser:
- `matcher.test.js`: name normalization and matching (exact, case, whitespace,
  no match, empty preferred, duplicates, partial/substring is not a match).
- `time-token.test.js` (E5, M10): `hasTimeToken(title)` for `@12pm`, `@9am`,
  `@12:30pm`, `@3:15 pm`, mixed case, token mid/end of title, multiple tokens;
  negatives: no `@`, `@` alone, `@25pm`, `@12:75pm`, `@0pm`, `me@12pm`,
  `email@domain.com`, empty/null.
- `notification-parse.test.js` (E5, M11): parsing an existing notification
  row's text/accessible name into minutes-before, so "1 hour before" and
  "60 minutes before" count as the same; "5 minutes before"; unrelated rows
  (e.g. "1 day before", "10 minutes before", email type) are not confused.
- `settings.test.js` (optional): defaults and key names, with a tiny in-memory
  stub of `chrome.storage.local`.

## 3. E2E tests (Playwright + fixtures)

### Loading the extension

```js
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  args: [
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
  ],
});
let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent("serviceworker");
const extensionId = new URL(sw.url()).host;
```

The manifest has no background service worker of its own, so tests may instead
find the extension id from `chrome://extensions` or add a minimal no-op service
worker. Prefer reading it from the manifest-less approach of opening
`chrome://extensions`; if unreliable, add an empty `"background":
{"service_worker": "src/background.js"}` (harmless for MV3). Decide in M2.

### Fixtures mimic Google Calendar

Google Calendar's DOM uses obfuscated, frequently changing class names, so the
extension selects by ARIA roles, aria labels and visible text. Fixtures copy the
*semantics* (roles, labels, text), not Google's classes:

- `tests/fixtures/quick-create.html`: calendar grid page; clicking a slot opens
  a `role="dialog"` with a title input and a calendar picker: a
  `role="combobox"` (aria-label like "Calendar") that opens a `role="listbox"`
  of `role="option"` items, one per calendar name ("Weng", "Work", "Family"...),
  with the selected one shown in the combobox.
- `tests/fixtures/event-edit-new.html`: full event details page for a new
  event, with the same style of calendar picker.
- `tests/fixtures/event-edit-existing.html`: full event details page for an
  existing event (has a Delete action / existing-event URL), to prove we don't
  touch it.
- `tests/fixtures/event-edit-notifications.html` (E5): full event details page
  with a title input (accessible name like "Add title") and a notifications
  section: existing notification rows (each with type/amount/unit shown as
  text or comboboxes) and an "Add notification" button that appends a new row
  with type ("Notification"/"Email"), amount and unit ("minutes"/"hours"/
  "days"/"weeks") controls. Supports `?mode=existing` and pre-seeded
  notifications via query params for duplicate tests.

Fixtures are served by Playwright route interception:

```js
await context.route("https://calendar.google.com/**", (route) => {
  const file = fixtureFor(route.request().url());
  return route.fulfill({ contentType: "text/html", body: readFileSync(file) });
});
```

So the content script runs on the real match pattern
`https://calendar.google.com/*` without network or sign-in.

### Setting extension storage in tests

From the popup page (`chrome-extension://<id>/src/popup/popup.html`) or the
service worker, evaluate `chrome.storage.local.set({...})`.

### E2E scenarios

| # | Scenario | Expected |
|---|----------|----------|
| 1 | Extension loads unpacked | No manifest/extension errors |
| 2 | Popup: type name, toggle on, reload popup | Values persisted |
| 3 | Quick-create, enabled, name matches | Preferred calendar selected |
| 4 | Quick-create, disabled | Default unchanged |
| 5 | Quick-create, no match | Default unchanged, one console.warn |
| 6 | Quick-create, user changes calendar after auto-select | User's choice kept |
| 7 | Full event page (new), enabled, match | Preferred calendar selected |
| 8 | Full event page (new), disabled / no match | Default unchanged |
| 9 | Full event page (existing event) | Calendar unchanged |
| 10 | Settings changed while tab open | Next new-event UI uses new settings |
| 11 | All scenarios | No uncaught page errors from content script (collect `pageerror` / console errors) |
| 12 | E5: notification fixture, no notifications, call add routine | "1 hour before" and "5 minutes before" rows added |
| 13 | E5: one of the two already present | Only the missing one added |
| 14 | E5: both already present (incl. "60 minutes before") | Nothing added; no extra "Add notification" click |
| 15 | E5: new event, type "Lunch @12pm" in title | Both notifications added; title still "Lunch @12pm"; start time unchanged |
| 16 | E5: existing event, rename title to include "@9am" | Both notifications added |
| 17 | E5: title without token / switch off | No notifications added |
| 18 | E5: quick-create with "@12pm" in title | No notification action in quick-create |

## Selector strategy

- All selectors in `src/content/selectors.js` only.
- Prefer, in order: ARIA role + accessible name (`getByRole`-style logic:
  `[role="dialog"]`, `[role="combobox"][aria-label]`, `[role="listbox"]`,
  `[role="option"]`), `aria-label`/`aria-labelledby` text, visible text.
- Avoid Google class names.
- When the human smoke test (M9) finds differences, update only this module and
  the fixtures.

## Human checkpoint (M9, final)

Only step that needs a human: smoke test on the real calendar.google.com while
signed in, with the unpacked extension loaded in Chrome. Checklist in
[epics-milestones.md](epics-milestones.md#m9-human-checkpoint-smoke-test-on-real-google-calendar-human)
and [status.md](status.md). The loop stops here and asks Weng.
