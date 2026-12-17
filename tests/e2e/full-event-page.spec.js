const { test, expect, CALENDAR_URL, NEW_EVENT_URL, EXISTING_EVENT_URL } = require("./helpers");

const pickerOf = (page) => page.getByRole("main").getByRole("combobox", { name: "Calendar" });

test("new event via the Create button gets the preferred calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  await page.goto(CALENDAR_URL);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/r\/eventedit$/);
  await expect(pickerOf(page)).toHaveText("Work");
  expect(page.pageErrors).toEqual([]);
});

test("new event page opened directly gets the preferred calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Family" });
  await page.goto(NEW_EVENT_URL);
  await expect(pickerOf(page)).toHaveText("Family");
});

test("More options from quick-create keeps the preferred calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Gym" });
  await page.goto(CALENDAR_URL);
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 10 AM" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Calendar" })).toHaveText("Gym");
  await page.getByRole("dialog").getByRole("textbox", { name: "Add title" }).fill("Run");
  await page.getByRole("button", { name: "More options" }).click();
  await expect(page.getByRole("main").getByRole("textbox", { name: "Title" })).toHaveValue("Run");
  await expect(pickerOf(page)).toHaveText("Gym");
});

test("disabled leaves the default calendar on the new event page", async ({ page, setSettings }) => {
  await setSettings({ enabled: false, preferredCalendarName: "Work" });
  await page.goto(NEW_EVENT_URL);
  await page.waitForTimeout(600);
  await expect(pickerOf(page)).toHaveText("Weng Fei Fung");
});

test("no match leaves the default calendar on the new event page and warns", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Nope" });
  await page.goto(NEW_EVENT_URL);
  await expect.poll(() => page.warnings.filter((w) => w.includes("Google Calendar Default")).length).toBe(1);
  await expect(pickerOf(page)).toHaveText("Weng Fei Fung");
});

test("editing an existing event does not change its calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  await page.goto(EXISTING_EVENT_URL);
  await expect(page.getByRole("button", { name: "Delete event" })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(pickerOf(page)).toHaveText("Family");
  expect(page.pageErrors).toEqual([]);
});

test("eventedit?overrides=... with delayed picker waits cleanly without warning", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  await page.goto(`${NEW_EVENT_URL}?overrides=test&pickerdelay=400`);
  await expect(pickerOf(page)).toHaveText("Work", { timeout: 5000 });
  expect(page.warnings.filter((w) => w.includes("Google Calendar Default"))).toEqual([]);
  expect(page.pageErrors).toEqual([]);
});

test("query-string updates on eventedit do not re-trigger auto-select on the same form", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  await page.goto(`${NEW_EVENT_URL}?overrides=1`);
  await expect(pickerOf(page)).toHaveText("Work");
  // User manually switches calendar, then Google updates the ?overrides= query.
  await pickerOf(page).click();
  await page.getByRole("option", { name: "Family" }).click();
  await expect(pickerOf(page)).toHaveText("Family");
  await page.evaluate(() => {
    history.replaceState({}, "", location.pathname + "?overrides=2");
    document.body.append(document.createElement("span")); // trigger MutationObserver
  });
  await page.waitForTimeout(600);
  await expect(pickerOf(page)).toHaveText("Family");
  expect(page.warnings.filter((w) => w.includes("Google Calendar Default"))).toEqual([]);
});
