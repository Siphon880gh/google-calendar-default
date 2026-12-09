// "@time" titles on the full event details page get "1 hour before" and
// "10 minutes before" notifications (fixture-based, real extension enabled).
const { test, expect, CALENDAR_URL, NEW_EVENT_URL, EXISTING_EVENT_URL } = require("./helpers");

async function readRows(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('ul[aria-label="Notifications"] > li')].map((row) => {
      const boxes = row.querySelectorAll('[role="combobox"]');
      return `${boxes[0].textContent} ${row.querySelector("input").value} ${boxes[1].textContent}`;
    })
  );
}
const addClicks = (page) => page.evaluate(() => Number(document.body.dataset.addClicks || 0));
const title = (page) => page.getByRole("main").getByRole("textbox", { name: "Title" });
const BOTH = ["Notification 30 minutes", "Notification 1 hours", "Notification 10 minutes"];

test.beforeEach(async ({ setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
});

test("new event: typing 'Lunch @12pm' adds both notifications", async ({ page }) => {
  await page.goto(CALENDAR_URL);
  await page.getByRole("button", { name: "Create" }).click();
  await title(page).pressSequentially("Lunch @12pm", { delay: 20 });
  await expect.poll(() => readRows(page)).toEqual(BOTH);
  await expect(title(page)).toHaveValue("Lunch @12pm");
  await expect(page.getByRole("textbox", { name: "Start time" })).toHaveValue("12:00pm");
  await expect(page.getByRole("main").getByRole("combobox", { name: "Calendar" })).toHaveText("Work");
  expect(page.pageErrors).toEqual([]);
});

test("existing event: renaming to include '@9am' adds both notifications", async ({ page }) => {
  await page.goto(EXISTING_EVENT_URL);
  await expect(title(page)).toHaveValue("Team sync");
  await page.waitForTimeout(500);
  expect(await addClicks(page)).toBe(0);
  await title(page).fill("Team sync @9am");
  await expect.poll(() => readRows(page)).toEqual(BOTH);
  await expect(title(page)).toHaveValue("Team sync @9am");
  await expect(page.getByRole("main").getByRole("combobox", { name: "Calendar" })).toHaveText("Family");
});

test("existing event already titled with '@3:15 pm' gets them when opened", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?text=${encodeURIComponent("Dentist @3:15 pm")}&notifs=none`);
  await expect.poll(() => readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
});

test("quick-create with '@12pm' then More options adds them on the details page", async ({ page }) => {
  await page.goto(CALENDAR_URL);
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 11 AM" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Add title" }).fill("Lunch @12pm");
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "More options" }).click();
  await expect(title(page)).toHaveValue("Lunch @12pm");
  await expect.poll(() => readRows(page)).toEqual(BOTH);
});

test("quick-create save with '@12pm' takes no notification action there", async ({ page }) => {
  await page.goto(CALENDAR_URL);
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 1 PM" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Add title" }).fill("Lunch @12pm");
  await page.waitForTimeout(500);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".chip")).toHaveText("Lunch @12pm · Work");
  expect(page.pageErrors).toEqual([]);
});

test("title without a token adds nothing", async ({ page }) => {
  await page.goto(NEW_EVENT_URL);
  await title(page).fill("Lunch at noon me@12pm");
  await page.waitForTimeout(800);
  expect(await readRows(page)).toEqual(["Notification 30 minutes"]);
  expect(await addClicks(page)).toBe(0);
});

test("switch off adds nothing", async ({ page, setSettings }) => {
  await setSettings({ enabled: false });
  await page.goto(NEW_EVENT_URL);
  await title(page).fill("Lunch @12pm");
  await page.waitForTimeout(800);
  expect(await addClicks(page)).toBe(0);
});

test("existing target notifications are not duplicated", async ({ page }) => {
  await page.goto(`${EXISTING_EVENT_URL}?notifs=notification-60-minutes,notification-10-minutes`);
  await title(page).fill("Standup @10am");
  await page.waitForTimeout(800);
  expect(await addClicks(page)).toBe(0);
  expect(await readRows(page)).toEqual(["Notification 60 minutes", "Notification 10 minutes"]);
});

test("a notification the user removes is not re-added while editing", async ({ page }) => {
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await title(page).fill("Call @9am");
  await expect.poll(() => readRows(page)).toEqual(["Notification 1 hours", "Notification 10 minutes"]);
  await page.getByRole("button", { name: "Remove notification" }).last().click();
  await title(page).fill("Call @9am with Sam");
  await page.waitForTimeout(800);
  expect(await readRows(page)).toEqual(["Notification 1 hours"]);
  expect(await addClicks(page)).toBe(2);
});

test("configured list: 1 hour and 30 minutes before are added", async ({ page, setSettings }) => {
  await setSettings({ atTimeNotifications: [{ amount: 1, unit: "hours" }, { amount: 30, unit: "minutes" }] });
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await title(page).fill("Lunch @12pm");
  await expect.poll(() => readRows(page)).toEqual(["Notification 1 hours", "Notification 30 minutes"]);
  expect(await addClicks(page)).toBe(2);
});

test("configured list: an existing matching notification is not duplicated", async ({ page, setSettings }) => {
  await setSettings({ atTimeNotifications: [{ amount: 30, unit: "minutes" }, { amount: 2, unit: "hours" }] });
  await page.goto(`${NEW_EVENT_URL}?notifs=notification-120-minutes`);
  await title(page).fill("Lunch @12pm");
  await expect.poll(() => readRows(page)).toEqual(["Notification 120 minutes", "Notification 30 minutes"]);
  expect(await addClicks(page)).toBe(1);
});

test("empty configured list: nothing is added", async ({ page, setSettings }) => {
  await setSettings({ atTimeNotifications: [] });
  await page.goto(`${NEW_EVENT_URL}?notifs=none`);
  await title(page).fill("Lunch @12pm");
  await page.waitForTimeout(900);
  expect(await addClicks(page)).toBe(0);
  expect(await readRows(page)).toEqual([]);
});
