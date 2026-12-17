// Title time style: TIME (plain time, default) or @TIME, chosen in the popup.
const { test, expect, NEW_EVENT_URL, EXISTING_EVENT_URL } = require("./helpers");

const BOTH = ["Notification 1 hours", "Notification 10 minutes"];
const DEFAULT_ROW = ["Notification 30 minutes"];
const title = (page) => page.getByRole("main").getByRole("textbox", { name: "Title" });
const rows = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('ul[aria-label="Notifications"] > li')].map((row) => {
      const boxes = row.querySelectorAll('[role="combobox"]:not(input)');
      return `${boxes[0].textContent} ${row.querySelector("input").value} ${boxes[1].textContent}`;
    })
  );
const addClicks = (page) => page.evaluate(() => Number(document.body.dataset.addClicks || 0));

async function typeAndBlur(page, text) {
  await title(page).fill(text);
  await title(page).blur();
}

test.beforeEach(async ({ setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
});

test("default (TIME): a title that starts with a plain time adds the notifications", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await typeAndBlur(page, "2pm Lunch");
  await expect.poll(() => rows(page)).toEqual(BOTH);
});

test("default (TIME): a title starting with @TIME still works", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await typeAndBlur(page, "@2pm Lunch");
  await expect.poll(() => rows(page)).toEqual(BOTH);
});

for (const text of ["Room 12", "3 people", "2pm2", "me@12pm", "Lunch 2pm", "Lunch @2pm"]) {
  test(`default (TIME): '${text}' does not trigger`, async ({ page }) => {
    await page.goto(NEW_EVENT_URL);
    await typeAndBlur(page, text);
    await page.waitForTimeout(1200);
    expect(await addClicks(page)).toBe(0);
    expect(await rows(page)).toEqual(DEFAULT_ROW);
  });
}

test("@TIME mode: plain times do not trigger, @times do", async ({ page, setSettings }) => {
  await setSettings({ timeTokenStyle: "atTime" });
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await typeAndBlur(page, "2pm Lunch");
  await page.waitForTimeout(1200);
  expect(await addClicks(page)).toBe(0);
  await typeAndBlur(page, "Lunch @2pm");
  await expect.poll(() => rows(page)).toEqual(BOTH);
});

test("existing event opened with a plain time is synced in TIME mode", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?text=${encodeURIComponent("10am Standup")}&notifs=notification-30-minutes`);
  await expect.poll(() => rows(page)).toEqual(BOTH);
});

test("existing event opened with a plain time is left alone in @TIME mode", async ({ page, setSettings }) => {
  await setSettings({ timeTokenStyle: "atTime" });
  await page.goto(`${EXISTING_EVENT_URL}?text=${encodeURIComponent("10am Standup")}&notifs=notification-30-minutes`);
  await page.waitForTimeout(1500);
  expect(await addClicks(page)).toBe(0);
  expect(await rows(page)).toEqual(DEFAULT_ROW);
});

test("changing the style applies to an open tab", async ({ page, setSettings }) => {
  await setSettings({ timeTokenStyle: "atTime" });
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await typeAndBlur(page, "2pm Lunch");
  await page.waitForTimeout(1200);
  expect(await addClicks(page)).toBe(0);
  await setSettings({ timeTokenStyle: "time" });
  await expect.poll(() => rows(page), { timeout: 8000 }).toEqual(BOTH);
});

test("popup: TIME is selected by default; choosing @TIME is saved and restored", async ({ page, extensionId, getSettings }) => {
  await page.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
  const time = page.locator('input[name="time-token-style"][value="time"]');
  const atTime = page.locator('input[name="time-token-style"][value="atTime"]');
  await expect(time).toBeChecked();
  await expect(atTime).not.toBeChecked();
  await expect(page.locator(".token-style")).toContainText("not recommended");
  await expect(page.locator(".token-style")).toContainText("a plain time at the start, like 2pm Lunch");
  await expect(page.locator(".style-note")).toContainText('Google Calendar may show the title as "2PM - @2PM"');
  expect((await getSettings()).timeTokenStyle).toBeUndefined();

  await atTime.check();
  await expect.poll(async () => (await getSettings()).timeTokenStyle).toBe("atTime");
  await page.reload();
  await expect(atTime).toBeChecked();

  await time.check();
  await expect.poll(async () => (await getSettings()).timeTokenStyle).toBe("time");
  expect(page.pageErrors).toEqual([]);
});
