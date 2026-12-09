const { test, expect } = require("./helpers");

test("popup saves the calendar name and switch, and restores them", async ({ page, extensionId, getSettings }) => {
  const popupUrl = `chrome-extension://${extensionId}/src/popup/popup.html`;
  await page.goto(popupUrl);

  const name = page.getByLabel("Preferred calendar name");
  const toggle = page.getByRole("switch", { name: "Use preferred calendar for new events" });
  await expect(name).toHaveValue("");
  await expect(toggle).not.toBeChecked();

  await name.fill("Work");
  await toggle.check();
  await expect.poll(getSettings).toEqual({ preferredCalendarName: "Work", enabled: true });

  await page.reload();
  await expect(page.getByLabel("Preferred calendar name")).toHaveValue("Work");
  await expect(page.getByRole("switch", { name: "Use preferred calendar for new events" })).toBeChecked();

  await page.getByRole("switch", { name: "Use preferred calendar for new events" }).uncheck();
  await expect.poll(getSettings).toEqual({ preferredCalendarName: "Work", enabled: false });
  expect(page.pageErrors).toEqual([]);
});
