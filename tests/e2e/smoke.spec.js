const { test, expect, CALENDAR_URL } = require("./helpers");

test("extension loads unpacked and exposes an id", async ({ extensionId }) => {
  expect(extensionId).toMatch(/^[a-p]{32}$/);
});

test("fixture is served under the calendar.google.com origin", async ({ page }) => {
  await page.goto(CALENDAR_URL);
  await expect(page).toHaveURL(/^https:\/\/calendar\.google\.com\//);
  await expect(page).toHaveTitle(/Google Calendar/);
  expect(page.pageErrors).toEqual([]);
});
