By Weng (Weng Fei Fung)
![Last Commit](https://img.shields.io/github/last-commit/Siphon880gh/google-calendar-default/main)
<a target="_blank" href="https://github.com/Siphon880gh" rel="nofollow"><img src="https://img.shields.io/badge/GitHub--blue?style=social&logo=GitHub" alt="Github" data-canonical-src="https://img.shields.io/badge/GitHub--blue?style=social&logo=GitHub" style="max-width:8.5ch;"></a>
<a target="_blank" href="https://www.linkedin.com/in/weng-fung/" rel="nofollow"><img src="https://img.shields.io/badge/LinkedIn-blue?style=flat&logo=linkedin&labelColor=blue" alt="Linked-In" data-canonical-src="https://img.shields.io/badge/LinkedIn-blue?style=flat&amp;logo=linkedin&amp;labelColor=blue" style="max-width:10ch;"></a>
<a target="_blank" href="https://www.youtube.com/@WengTeachesCode/" rel="nofollow"><img src="https://img.shields.io/badge/Youtube-red?style=flat&logo=youtube&labelColor=red" alt="Youtube" data-canonical-src="https://img.shields.io/badge/Youtube-red?style=flat&amp;logo=youtube&amp;labelColor=red" style="max-width:10ch;"></a>

**Google Calendar Default** is a Chrome extension for Google Calendar on the web. Type the name of your preferred calendar once, and every new event you create (from the quick-create popup or the full event page) starts on that calendar instead of Google's default. As a bonus, start an event title with a time like `12pm` and it adds the notifications you've configured in the popup (1 hour and 10 minutes before by default).

## Features

- **Preferred calendar for new events:** pre-selects your calendar in the calendar dropdown of:
  - the **quick-create popup** (click an empty slot on the calendar grid), and
  - the **full event details page** (the **Create** button or **More options**).
- **Leaves existing events alone:** editing an existing event never changes its calendar.
- **Fails quietly:** if no calendar matches the name, Google's default stays selected and a single warning is logged to the console.
- **Respects your choice:** if you switch to another calendar after it's auto-selected, the extension won't switch it back.
- **Title-time notifications:** a title that starts with a time such as `12pm` or `3:15 pm` (or, in the @TIME style, contains `@12pm`) gets the notifications listed under **@time notifications** in the popup (**1 hour before** and **10 minutes before** by default), added through Google Calendar's own **Add notification**, with no duplicates.
- **One on/off switch** in the popup controls both features. Changes apply right away, even in open tabs.
- **"No such calendar" warning:** the extension reads the calendar names in Calendar's left sidebar ("My calendars" and "Other calendars"). If the name you typed isn't one of them, the popup warns `No calendar named "X" found.` and lists the calendars it found. If it hasn't seen the sidebar yet, it asks you to open Google Calendar once.
- **It's not working?** link in the popup opens short troubleshooting steps.

## Install (Load unpacked)

1. Clone or download this repo.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the **`extension`** folder inside this repo (the folder that contains `manifest.json`).
5. Pin **Google Calendar Default** from the extensions (puzzle) menu so the popup is one click away.

## Usage

1. Click the extension's icon to open the popup.
2. Type your preferred calendar's name exactly as it appears in Google Calendar's calendar dropdown (case and extra spaces don't matter, but it must be the whole name).
3. Turn on the switch. Settings save automatically.
4. Optionally edit the **@time notifications** list: change an amount or unit, remove an entry with **✕**, or add one with **+ Add notification**.
5. Optionally pick the **Title time style**: **TIME** (default, a plain time like `2pm`) or **@TIME** (like `@2pm`, not recommended).

![Popup showing the "It's not working?" troubleshooting panel and a warning that no calendar named "Wrk" was found (local test)](docs/screenshots/popup.png)

Now create an event. In the quick-create popup the calendar dropdown switches to your preferred calendar:

![Quick-create popup with the preferred calendar "Work" auto-selected (local test fixture)](docs/screenshots/quick-create.png)

The same happens on the full event details page, whether you open it with **Create** or **More options**:

![Full event details page with the preferred calendar "Work" auto-selected (local test fixture)](docs/screenshots/full-event-page.png)

## "@time" notifications

When an event's title starts with a time, the extension makes sure the event has each notification in the popup's **@time notifications** list. By default these are:

- **1 hour before**
- **10 minutes before**

You can change the list in the popup: each entry is a number plus **minutes** or **hours** "before". Use **✕** to remove an entry and **+ Add notification** to add one. Duplicates (for example 60 minutes and 1 hour) are kept only once, and an empty list means no notifications are added.

![Event titled "12pm Lunch with Sam" with 1-hour and 10-minute notifications added (local test fixture)](docs/screenshots/at-time-notifications.png)

Details:

- **Title time style:** the popup's **Title time style** chooses what counts as a token.
  - **TIME** (default): a plain time at the start of the title, such as `12pm Lunch`, `9am`, `12:30pm` or `3:15 pm`. After am/pm the title must end, or the next character must be a space or punctuation (hyphen, underscore, colon, and so on). `2pm-standup` and `2pm: notes` count. `Lunch 12pm`, `12pmish` and `2pm2` do not. A leading `@` is also accepted, so `@2pm Lunch` counts.
  - **@TIME** (not recommended): only an `@time` token anywhere in the title, such as `Lunch @12pm`, `@9am`, `@12:30pm` or `@3:15 pm`. It's not recommended because Google Calendar may show the title as "2PM - @2PM": Google doesn't recognize the typed `@2pm` as a time to strip when the event is booked at that time.
- **Token format:** in both styles, with any capitalization. The hour is 1 to 12, minutes are optional, and there can be one space before am/pm. An email address like `me@12pm.com` or `name@12pm` doesn't count.
- **It only triggers notifications.** The token doesn't change the event's start time and stays in the title.
- **Where it runs:** on the full event details page, both when you create a new event and when you rename an existing one. The quick-create popup has no notification controls, so a token typed there is handled on the details page instead, either when you click **More options** or the next time you open that event to edit it.
- **Exactly your list:** the extension reads the notifications already on the event. Ones that match your list are kept and never added twice (1 hour and 60 minutes count as the same), and any other popup notification on the event is removed, including the 30-minute default and duplicates. **Email notifications are left alone**, as are notifications whose time can't be read.
- **When it runs:** when the title field loses focus (you click or tab away), not while you type, and when you open an existing event whose title already starts with a time. After that it runs again only if you change the time (for example `12pm` to `1pm`) or remove it and type it again, so a notification you delete afterwards stays deleted while the time stays the same. Existing events load their notifications a moment after the title, so the extension waits for them to settle first.
- **The form is locked briefly:** while notifications are being changed, a transparent overlay blocks the mouse and keyboard on the page (and the event form is marked busy), so you can't edit half-updated rows. It is always released when the sync finishes, fails, or after 6 seconds at most.
- **All-day events:** Google's all-day notifications are "N days before at a time", with no minutes or hours. The extension turns each configured offset into a clock time relative to the leading time: with `11am` and the defaults you get **0 days before at 10:00am** and **0 days before at 10:50am**. An offset that reaches back past midnight becomes "1 day before" at the right time (for example `12:30am` and 1 hour gives 1 day before at 11:30pm). The same keep / add / remove rules apply, comparing the real notification time. The all-day check is the **All day** box, or a row that has a "before at" time.
- **Only events with a leading time:** events whose titles don't start with a time keep their notifications untouched. Removing the time doesn't undo anything.
- Notifications are added to the open form. Click **Save** in Google Calendar as usual to keep them.

## Troubleshooting

Click **It's not working?** in the popup to see these steps:

- Load unpacked must point at the `extension` folder, not the project root.
- After installing or updating, click reload on the extension in `chrome://extensions`, then refresh the Google Calendar tab.
- Make sure the switch is on.
- Type the calendar name exactly as it appears under "My calendars" or "Other calendars" in Calendar's left sidebar (case doesn't matter).
- The extension works on calendar.google.com in the browser, for new events only.
- @time notifications are added on the full event details page.

If the popup says `No calendar named "X" found.`, check the spelling against the list it shows under "Calendars found:".

## How it works

- A Manifest V3 content script runs on `https://calendar.google.com/*` and watches the page with one debounced `MutationObserver`.
- Google Calendar's class names are obfuscated and change often, so elements are found by **ARIA roles, aria-labels and visible text**. All selectors live in one module, [`extension/src/content/selectors.js`](extension/src/content/selectors.js).
- It acts the way a user would: opening the calendar dropdown and clicking the option, or clicking **Add notification** and filling the new row.
- Settings are stored in `chrome.storage.local`. The extension only asks for the `storage` permission.

Project layout:

```
extension/            # Load this folder unpacked
  manifest.json
  src/popup/          # popup UI (name + switch)
  src/shared/         # settings (chrome.storage)
  src/content/        # content script: selectors, matcher, @time parser, notifications
tests/
  unit/               # node --test: matcher, settings, @time token, notification parsing
  e2e/                # Playwright: unpacked extension + local Google Calendar fixture
  fixtures/           # calendar.html, a stand-in for calendar.google.com
scripts/              # manifest/README checks, screenshot generator
docs/plan/            # epics, milestones, dependency graph, loop prompt, status
```

## Development & testing

Requires Node 22 or newer.

```bash
npm install
npx playwright install chromium   # first time only
npm test                          # manifest check + unit tests + Playwright E2E + README check
npm run screenshots               # regenerate docs/screenshots/*.png
```

The end-to-end tests load the unpacked extension in Playwright's Chromium and serve a local fixture ([`tests/fixtures/calendar.html`](tests/fixtures/calendar.html)) for every `https://calendar.google.com` request, so no network or Google sign-in is needed. The screenshots above come from that fixture too.

## Limitations

- **MVP scope:** one preferred calendar and a configurable list of @time notifications (minutes or hours before), with no other options.
- **Depends on Google Calendar's accessible markup.** If Google changes the labels or roles of the calendar dropdown or the notification controls, update `extension/src/content/selectors.js`. The automated tests use a local fixture that mimics Google Calendar, so a real signed-in check on calendar.google.com is still the final word.
- The calendar name must match the whole name shown in Google Calendar (partial names don't match).
- English UI labels are assumed ("Calendar", "Add notification", "Notification", "minutes", "hours", "days", "Time of day", "All day").
- Tokens typed in quick-create and saved directly from there get their notifications only when the event is next opened on the details page.
