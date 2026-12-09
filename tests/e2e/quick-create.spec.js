const { test, expect, CALENDAR_URL } = require("./helpers");

// Real quick-create shows the calendar as a collapsed row
// (span[data-key="calendar"]); the "Calendar" combobox is hidden until expanded.
const shownCalendar = (dialog) => dialog.locator('[data-key="calendar"]');

async function openQuickCreate(page) {
  await page.goto(CALENDAR_URL);
  await page.getByRole("gridcell", { name: "Wednesday, December 9, 12 PM" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

test("enabled + matching name selects the preferred calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "work" });
  const dialog = await openQuickCreate(page);
  await expect(shownCalendar(dialog)).toHaveText("Work");
  await expect(dialog.getByRole("combobox", { name: "Calendar" })).toHaveText("Work");
  await expect(dialog.getByRole("combobox", { name: "Calendar" })).toHaveAttribute("aria-expanded", "false");
  expect(page.pageErrors).toEqual([]);
});

test("disabled leaves the default calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: false, preferredCalendarName: "Work" });
  const dialog = await openQuickCreate(page);
  await page.waitForTimeout(600);
  await expect(shownCalendar(dialog)).toHaveText("Weng Fei Fung");
});

test("empty name leaves the default calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "  " });
  const dialog = await openQuickCreate(page);
  await page.waitForTimeout(600);
  await expect(shownCalendar(dialog)).toHaveText("Weng Fei Fung");
});

test("no matching calendar leaves the default and warns once", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "School" });
  const dialog = await openQuickCreate(page);
  await expect.poll(() => page.warnings.filter((w) => w.includes("Google Calendar Default")).length).toBe(1);
  await page.waitForTimeout(500);
  const picker = dialog.getByRole("combobox", { name: "Calendar" });
  await expect(shownCalendar(dialog)).toHaveText("Weng Fei Fung");
  await expect(picker).toHaveAttribute("aria-expanded", "false");
  expect(page.warnings.filter((w) => w.includes("Google Calendar Default"))).toHaveLength(1);
  expect(page.pageErrors).toEqual([]);
});

test("a manual change after auto-select is kept", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  const dialog = await openQuickCreate(page);
  const picker = dialog.getByRole("combobox", { name: "Calendar" });
  await expect(picker).toHaveText("Work");
  await picker.click();
  await page.getByRole("option", { name: "Family" }).click();
  await page.waitForTimeout(600);
  await expect(picker).toHaveText("Family");
});

test("saving keeps the auto-selected calendar", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Gym" });
  const dialog = await openQuickCreate(page);
  await expect(dialog.getByRole("combobox", { name: "Calendar" })).toHaveText("Gym");
  await dialog.getByRole("textbox", { name: "Add title" }).fill("Workout");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.locator('[data-calendar="Gym"]')).toHaveText("Workout · Gym");
});

test("disabled keeps the calendar row collapsed", async ({ page, setSettings }) => {
  await setSettings({ enabled: false, preferredCalendarName: "Work" });
  const dialog = await openQuickCreate(page);
  await page.waitForTimeout(600);
  await expect(dialog.getByRole("combobox", { name: "Calendar" })).toBeHidden();
  await expect(dialog.getByRole("button", { name: /Weng Fei Fung/ })).toBeVisible();
});

test("already on the preferred calendar: the row stays collapsed", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "weng fei fung" });
  const dialog = await openQuickCreate(page);
  await page.waitForTimeout(600);
  await expect(dialog.getByRole("combobox", { name: "Calendar" })).toBeHidden();
  await expect(shownCalendar(dialog)).toHaveText("Weng Fei Fung");
});
