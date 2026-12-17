// Tests the notification routine directly: the content-script modules are
// loaded into the fixture page so ensureAtTimeNotifications can be called.
// (The extension itself stays disabled here, so it doesn't act on its own.)
const path = require("node:path");
const { test, expect, NEW_EVENT_URL, EXISTING_EVENT_URL, EXTENSION_PATH } = require("./helpers");

const MODULES = [
  path.join(EXTENSION_PATH, "src/shared/log.js"),
  ...["matcher", "time-token", "selectors", "actions", "notifications"].map((m) =>
    path.join(EXTENSION_PATH, "src/content", `${m}.js`)
  ),
];

async function loadModules(page) {
  for (const file of MODULES) await page.addScriptTag({ path: file });
}

async function readRows(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('ul[aria-label="Notifications"] > li')].map((row) => {
      const boxes = row.querySelectorAll('[role="combobox"]');
      return `${boxes[0].textContent} ${row.querySelector("input").value} ${boxes[1].textContent}`;
    })
  );
}

const addClicks = (page) => page.evaluate(() => Number(document.body.dataset.addClicks));
const ensure = (page) =>
  page.evaluate(() => GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]')));

test("none of the targets present: both are added, the other default row is removed", async ({ page }) => {
  await page.goto(NEW_EVENT_URL);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [60, 10], removed: [30], allDay: false });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(2);
  expect(page.pageErrors).toEqual([]);
});

test("one present: only the missing one is added", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [10], removed: [], allDay: false });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(1);
});

test("both present (60 minutes counts as 1 hour): nothing added, nothing removed, no clicks", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-10-minutes,notification-60-minutes`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [], removed: [], allDay: false });
  expect(await readRows(page)).toEqual(["Notification 10 minutes", "Notification 60 minutes"]);
  expect(await addClicks(page)).toBe(0);
});

test("extra, duplicate and out-of-config rows are removed; emails stay", async ({ page }) => {
  await page.goto(
    `${EXISTING_EVENT_URL}?notifs=notification-5-minutes,email-1-hours,notification-1-hours,notification-60-minutes,notification-2-days`
  );
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [10], removed: [2880, 60, 5], allDay: false });
  expect(await readRows(page)).toEqual(["Email 1 hours", "Notification 1 hours", "Notification 10 minutes"]);
});

test("email notifications do not count as targets", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=email-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [60, 10], removed: [], allDay: false });
  expect(await readRows(page)).toEqual(["Email 1 hours", "Notification 1 hours", "Notification 10 minutes"]);
});

test("running twice still leaves exactly one of each", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await loadModules(page);
  await ensure(page);
  expect(await ensure(page)).toEqual({ added: [], removed: [], allDay: false });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(2);
});

test("a configured list is honoured: exactly 15 minutes", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours,notification-10-minutes`);
  await loadModules(page);
  const result = await page.evaluate(() =>
    GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]'), [{ amount: 15, unit: "minutes" }])
  );
  expect(result).toEqual({ added: [15], removed: [10, 60], allDay: false });
  expect(await readRows(page)).toEqual(["Notification 15 minutes"]);
});

test("an empty configured list removes the popup notifications", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours,email-5-minutes`);
  await loadModules(page);
  const result = await page.evaluate(() => GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]'), []));
  expect(result).toEqual({ added: [], removed: [60], allDay: false });
  expect(await readRows(page)).toEqual(["Email 5 minutes"]);
});

// ---- All-day events: "N days before at <time>" rows --------------------------
const readAllDay = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('ul[aria-label="Notifications"] > li')].map((row) => {
      const boxes = row.querySelectorAll('[role="combobox"]:not(input)');
      return `${boxes[0].textContent} ${row.querySelector('input[type="number"]').value} ${boxes[1].textContent} ${row.querySelector('input[aria-label="Time of day"]').value}`;
    })
  );
const ensureAllDay = (page, tokenMinutes, configured) =>
  page.evaluate(
    ([tm, cfg]) => GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]'), cfg, { tokenMinutes: tm }),
    [tokenMinutes, configured === undefined ? null : configured]
  );

test("all-day @11am: Google's default 1 day before at 9am is replaced by 10:00am and 10:50am same day", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?allday=1`);
  await loadModules(page);
  expect(await ensureAllDay(page, 11 * 60)).toEqual({ added: [-600, -650], removed: [1440 - 540], allDay: true });
  expect(await readAllDay(page)).toEqual(["Notification 0 days 10:00am", "Notification 0 days 10:50am"]);
});

test("all-day: matching rows are kept, extras removed, email left alone", async ({ page }) => {
  await page.goto(
    `${EXISTING_EVENT_URL}?allday=1&notifs=notification-0-days-10:00am,email-1-days-9:00am,notification-3-days-9:00am,notification-0-days-10:50am`
  );
  await loadModules(page);
  expect(await ensureAllDay(page, 11 * 60)).toEqual({ added: [], removed: [3 * 1440 - 540], allDay: true });
  expect(await readAllDay(page)).toEqual(["Notification 0 days 10:00am", "Email 1 days 9:00am", "Notification 0 days 10:50am"]);
  expect(await addClicks(page)).toBe(0);
});

test("all-day: an equivalent row on another day/time is not duplicated", async ({ page }) => {
  // @12:30am: 1 hour before = 11:30pm the day before; 10 minutes before = 12:20am
  await page.goto(`${EXISTING_EVENT_URL}?allday=1&notifs=notification-1-days-11:30pm`);
  await loadModules(page);
  expect(await ensureAllDay(page, 30)).toEqual({ added: [-20], removed: [], allDay: true });
  expect(await readAllDay(page)).toEqual(["Notification 1 days 11:30pm", "Notification 0 days 12:20am"]);
  expect(await addClicks(page)).toBe(1);
});

test("all-day: a configured list is honoured (30 minutes before @9am = 8:30am)", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?allday=1&notifs=none`);
  await loadModules(page);
  await ensureAllDay(page, 9 * 60, [{ amount: 30, unit: "minutes" }]);
  expect(await readAllDay(page)).toEqual(["Notification 0 days 8:30am"]);
});

test("all-day: a time that cannot be set removes the wrongly filled row instead of leaving 9:00am", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?allday=1&notifs=none`);
  await loadModules(page);
  // Make the time field reject everything, like a field that ignores typed times.
  await page.evaluate(() => {
    document.addEventListener("click", () => {}, true);
    const add = document.querySelector(".add-notif");
    add.addEventListener("click", () => {
      const tod = document.querySelector('input[aria-label="Time of day"]');
      if (tod) Object.defineProperty(tod, "value", { get: () => "9:00am", set: () => {}, configurable: true });
    });
  });
  const result = await ensureAllDay(page, 11 * 60);
  expect(result.added).toEqual([]);
  expect(await readAllDay(page)).toEqual([]);
});

test("a hidden Notifications list earlier in the DOM does not mask the visible list", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none&hiddennotif=1`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [60, 10], removed: [], allDay: false });
  const visibleRows = await page.evaluate(() =>
    [...document.querySelectorAll('ul[aria-label="Notifications"]')]
      .filter((u) => u.getClientRects().length > 0)[0]
      .querySelectorAll("li").length
  );
  expect(visibleRows).toBe(2);
  expect(page.warnings.filter((w) => w.includes("did not add a row"))).toEqual([]);
});

test("a disabled Add notification button is skipped instead of warning 'did not add a row'", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none&disabledadd=1`);
  await loadModules(page);
  const res = await ensure(page);
  expect(res.added).toEqual([]);
  expect(page.warnings.filter((w) => w.includes("did not add a row"))).toEqual([]);
});
