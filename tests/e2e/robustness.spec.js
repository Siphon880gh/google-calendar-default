const { test, expect, CALENDAR_URL, NEW_EVENT_URL } = require("./helpers");

const quickPicker = (page) => page.getByRole("dialog").getByRole("combobox", { name: "Calendar" });

async function openQuickCreate(page, hour = "12 PM") {
  await page.getByRole("gridcell", { name: `Wednesday, December 9, ${hour}` }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("settings changed while the tab is open apply to the next new event", async ({ page, setSettings }) => {
  await setSettings({ enabled: false, preferredCalendarName: "Work" });
  await page.goto(CALENDAR_URL);
  await openQuickCreate(page);
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog").locator('[data-key="calendar"]')).toHaveText("Weng Fei Fung");
  await page.getByRole("button", { name: "Close" }).click();

  await setSettings({ enabled: true });
  await openQuickCreate(page, "2 PM");
  await expect(quickPicker(page)).toHaveText("Work");
  await page.getByRole("button", { name: "Close" }).click();

  await setSettings({ preferredCalendarName: "Family" });
  await openQuickCreate(page, "3 PM");
  await expect(quickPicker(page)).toHaveText("Family");
  expect(page.pageErrors).toEqual([]);
});

test("reopening quick-create applies the preferred calendar again", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Work" });
  await page.goto(CALENDAR_URL);
  await openQuickCreate(page);
  await expect(quickPicker(page)).toHaveText("Work");
  await quickPicker(page).click();
  await page.getByRole("option", { name: "Gym" }).click();
  await expect(quickPicker(page)).toHaveText("Gym");
  await page.getByRole("button", { name: "Close" }).click();
  await openQuickCreate(page, "9 AM");
  await expect(quickPicker(page)).toHaveText("Work");
});

test("navigating between grid and new event pages keeps working", async ({ page, setSettings }) => {
  await setSettings({ enabled: true, preferredCalendarName: "Gym" });
  await page.goto(NEW_EVENT_URL);
  const mainPicker = page.getByRole("main").getByRole("combobox", { name: "Calendar" });
  await expect(mainPicker).toHaveText("Gym");
  await page.getByRole("button", { name: "Close" }).click();
  await openQuickCreate(page);
  await expect(quickPicker(page)).toHaveText("Gym");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await expect(mainPicker).toHaveText("Gym");
  expect(page.pageErrors).toEqual([]);
});
