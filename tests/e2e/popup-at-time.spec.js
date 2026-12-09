// Popup: editable list of "@time" notifications (defaults 1 hour + 10 minutes).
const { test, expect } = require("./helpers");

const DEFAULTS = [
  { amount: 1, unit: "hours" },
  { amount: 10, unit: "minutes" },
];

async function openPopup(page, extensionId) {
  await page.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
}

const amounts = (page) => page.locator('#at-time-list input[type="number"]');
const units = (page) => page.locator("#at-time-list select");

test("shows the default list and persists add/remove", async ({ page, extensionId, getSettings }) => {
  await openPopup(page, extensionId);
  await expect(amounts(page)).toHaveCount(2);
  await expect(amounts(page).nth(0)).toHaveValue("1");
  await expect(units(page).nth(0)).toHaveValue("hours");
  await expect(amounts(page).nth(1)).toHaveValue("10");
  await expect(units(page).nth(1)).toHaveValue("minutes");
  expect((await getSettings()).atTimeNotifications).toBeUndefined();

  // Add: suggests a value not already in the list.
  await page.getByRole("button", { name: "+ Add notification" }).click();
  await expect(amounts(page)).toHaveCount(3);
  await expect(amounts(page).nth(2)).toHaveValue("15");
  await expect.poll(async () => (await getSettings()).atTimeNotifications).toEqual([
    ...DEFAULTS,
    { amount: 15, unit: "minutes" },
  ]);

  // Edit the added entry to 30 minutes.
  await amounts(page).nth(2).fill("30");
  await amounts(page).nth(2).press("Tab");
  await expect.poll(async () => (await getSettings()).atTimeNotifications).toEqual([
    ...DEFAULTS,
    { amount: 30, unit: "minutes" },
  ]);

  // Remove the 10-minute entry.
  await page.getByRole("button", { name: "Remove 10 minutes before" }).click();
  await expect(amounts(page)).toHaveCount(2);
  await expect.poll(async () => (await getSettings()).atTimeNotifications).toEqual([
    { amount: 1, unit: "hours" },
    { amount: 30, unit: "minutes" },
  ]);

  await page.reload();
  await expect(amounts(page)).toHaveCount(2);
  await expect(amounts(page).nth(1)).toHaveValue("30");
  expect(page.pageErrors).toEqual([]);
});

test("removing every entry stores an empty list", async ({ page, extensionId, getSettings }) => {
  await openPopup(page, extensionId);
  await page.getByRole("button", { name: "Remove 1 hour before" }).click();
  await page.getByRole("button", { name: "Remove 10 minutes before" }).click();
  await expect(amounts(page)).toHaveCount(0);
  await expect(page.getByText("No notifications will be added.")).toBeVisible();
  await expect.poll(async () => (await getSettings()).atTimeNotifications).toEqual([]);
});

test("a duplicate entry is dropped", async ({ page, extensionId, getSettings, setSettings }) => {
  await setSettings({ atTimeNotifications: DEFAULTS });
  await openPopup(page, extensionId);
  await expect(amounts(page)).toHaveCount(2);
  await amounts(page).nth(1).fill("60");
  await amounts(page).nth(1).press("Tab");
  await expect(amounts(page)).toHaveCount(1);
  expect((await getSettings()).atTimeNotifications).toEqual([{ amount: 1, unit: "hours" }]);
});
