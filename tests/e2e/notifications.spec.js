// Tests the notification routine directly: the content-script modules are
// loaded into the fixture page so ensureAtTimeNotifications can be called.
// (The extension itself stays disabled here, so it doesn't act on its own.)
const path = require("node:path");
const { test, expect, NEW_EVENT_URL, EXISTING_EVENT_URL, EXTENSION_PATH } = require("./helpers");

const MODULES = ["matcher", "time-token", "selectors", "actions", "notifications"].map((m) =>
  path.join(EXTENSION_PATH, "src/content", `${m}.js`)
);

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
  expect(await ensure(page)).toEqual({ added: [60, 10], removed: [30] });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(2);
  expect(page.pageErrors).toEqual([]);
});

test("one present: only the missing one is added", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [10], removed: [] });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(1);
});

test("both present (60 minutes counts as 1 hour): nothing added, nothing removed, no clicks", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-10-minutes,notification-60-minutes`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [], removed: [] });
  expect(await readRows(page)).toEqual(["Notification 10 minutes", "Notification 60 minutes"]);
  expect(await addClicks(page)).toBe(0);
});

test("extra, duplicate and out-of-config rows are removed; emails stay", async ({ page }) => {
  await page.goto(
    `${EXISTING_EVENT_URL}?notifs=notification-5-minutes,email-1-hours,notification-1-hours,notification-60-minutes,notification-2-days`
  );
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [10], removed: [2880, 60, 5] });
  expect(await readRows(page)).toEqual(["Email 1 hours", "Notification 1 hours", "Notification 10 minutes"]);
});

test("email notifications do not count as targets", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=email-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual({ added: [60, 10], removed: [] });
  expect(await readRows(page)).toEqual(["Email 1 hours", "Notification 1 hours", "Notification 10 minutes"]);
});

test("running twice still leaves exactly one of each", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await loadModules(page);
  await ensure(page);
  expect(await ensure(page)).toEqual({ added: [], removed: [] });
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  expect(await addClicks(page)).toBe(2);
});

test("a configured list is honoured: exactly 15 minutes", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours,notification-10-minutes`);
  await loadModules(page);
  const result = await page.evaluate(() =>
    GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]'), [{ amount: 15, unit: "minutes" }])
  );
  expect(result).toEqual({ added: [15], removed: [10, 60] });
  expect(await readRows(page)).toEqual(["Notification 15 minutes"]);
});

test("an empty configured list removes the popup notifications", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours,email-5-minutes`);
  await loadModules(page);
  const result = await page.evaluate(() => GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]'), []));
  expect(result).toEqual({ added: [], removed: [60] });
  expect(await readRows(page)).toEqual(["Email 5 minutes"]);
});
