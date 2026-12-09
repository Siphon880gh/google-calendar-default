// The content script reads calendar names from the left sidebar and records
// "no such calendar" when auto-select can't find the preferred calendar.
const { test, expect, CALENDAR_URL } = require("./helpers");

test("sidebar calendar names are saved to storage", async ({ page, getSettings }) => {
  await page.goto(CALENDAR_URL);
  await expect.poll(async () => (await getSettings()).knownCalendars).toEqual(["Weng Fei Fung", "Work", "Family", "Gym"]);
  expect(typeof (await getSettings()).knownCalendarsUpdatedAt).toBe("number");
});

test("sidebar changes update the saved names", async ({ page, getSettings }) => {
  await page.goto(CALENDAR_URL);
  await expect.poll(async () => (await getSettings()).knownCalendars?.length).toBe(4);
  await page.evaluate(() => window.fixtureAddSidebarCalendar("PERSONAL"));
  await expect
    .poll(async () => (await getSettings()).knownCalendars)
    .toEqual(["Weng Fei Fung", "Work", "Family", "Gym", "PERSONAL"]);
});

test("custom sidebar lists via query params are read", async ({ page, getSettings }) => {
  await page.goto(`${CALENDAR_URL}?my=${encodeURIComponent("Alpha,Birthdays")}&other=${encodeURIComponent("Podcast Studio")}`);
  await expect.poll(async () => (await getSettings()).knownCalendars).toEqual(["Alpha", "Birthdays", "Podcast Studio"]);
});

test("failed auto-select saves lastError; a successful one clears it", async ({ page, setSettings, getSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "School" });
  await page.goto(CALENDAR_URL);
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 12 PM" }).click();
  await expect.poll(async () => (await getSettings()).lastError?.type).toBe("no-such-calendar");
  expect((await getSettings()).lastError.name).toBe("School");
  expect(page.warnings.some((w) => w.includes('No calendar named "School"'))).toBe(true);
  await page.getByRole("button", { name: "Close" }).click();

  await setSettings({ preferredCalendarName: "Work" });
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 2 PM" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Calendar" })).toHaveText("Work");
  await expect.poll(async () => (await getSettings()).lastError).toBeNull();
});
