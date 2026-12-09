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
    [...document.querySelectorAll('[role="list"][aria-label="Notifications"] [role="listitem"]')].map((row) => {
      const boxes = row.querySelectorAll('[role="combobox"]');
      return `${boxes[0].textContent} ${row.querySelector("input").value} ${boxes[1].textContent}`;
    })
  );
}

const addClicks = (page) => page.evaluate(() => Number(document.body.dataset.addClicks));
const ensure = (page) =>
  page.evaluate(() => GCD.notifications.ensureAtTimeNotifications(document.querySelector('[role="main"]')));

test("none of the targets present: both are added", async ({ page }) => {
  await page.goto(NEW_EVENT_URL);
  await loadModules(page);
  expect(await ensure(page)).toEqual([60, 5]);
  expect(await readRows(page)).toEqual([
    "Notification 30 minutes",
    "Notification 1 hours",
    "Notification 5 minutes",
  ]);
  expect(await addClicks(page)).toBe(2);
  expect(page.pageErrors).toEqual([]);
});

test("one present: only the missing one is added", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual([5]);
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 5 minutes"]);
  expect(await addClicks(page)).toBe(1);
});

test("both present (60 minutes counts as 1 hour): nothing added, no clicks", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-5-minutes,notification-60-minutes`);
  await loadModules(page);
  expect(await ensure(page)).toEqual([]);
  expect(await readRows(page)).toHaveLength(2);
  expect(await addClicks(page)).toBe(0);
});

test("email notifications do not count", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=email-1-hours`);
  await loadModules(page);
  expect(await ensure(page)).toEqual([60, 5]);
  expect(await readRows(page)).toEqual(["Email 1 hours", "Notification 1 hours", "Notification 5 minutes"]);
});

test("running twice still leaves exactly one of each", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await loadModules(page);
  await ensure(page);
  expect(await ensure(page)).toEqual([]);
  expect(await readRows(page)).toEqual(["Notification 1 hours", "Notification 5 minutes"]);
  expect(await addClicks(page)).toBe(2);
});
