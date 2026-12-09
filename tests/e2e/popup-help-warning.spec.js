const { test, expect } = require("./helpers");

const popupUrl = (id) => `chrome-extension://${id}/src/popup/popup.html`;

test("no calendar list seen yet: gentle note", async ({ page, extensionId }) => {
  await page.goto(popupUrl(extensionId));
  await page.getByLabel("Preferred calendar name").fill("PERSONAL");
  const status = page.locator("#calendar-status");
  await expect(status).toBeVisible();
  await expect(status).toHaveText("Open Google Calendar once so the extension can see your calendars.");
  await expect(status).toHaveClass(/status-note/);
});

test("empty name shows no warning or note", async ({ page, extensionId }) => {
  await page.goto(popupUrl(extensionId));
  await expect(page.getByLabel("Preferred calendar name")).toHaveValue("");
  await expect(page.locator("#calendar-status")).toBeHidden();
});

test("typed name not in the sidebar list: warning with the calendars found", async ({ page, extensionId, setSettings }) => {
  await setSettings({ knownCalendars: ["Weng approved gmail calendar invites", "Birthdays", "PERSONAL"], knownCalendarsUpdatedAt: 1 });
  await page.goto(popupUrl(extensionId));
  const name = page.getByLabel("Preferred calendar name");
  const status = page.locator("#calendar-status");

  await name.fill("personel");
  await expect(status).toHaveClass(/status-warning/);
  await expect(status.locator(".status-text")).toHaveText('No calendar named "personel" found.');
  await expect(status.locator("li")).toHaveText(["Weng approved gmail calendar invites", "Birthdays", "PERSONAL"]);

  await name.fill("  personal ");
  await expect(status).toBeHidden();
});

test("matching name is silent; sidebar list updates live", async ({ page, extensionId, setSettings }) => {
  await setSettings({ preferredCalendarName: "Mixotype", knownCalendars: ["Birthdays"], knownCalendarsUpdatedAt: 1 });
  await page.goto(popupUrl(extensionId));
  const status = page.locator("#calendar-status");
  await expect(status.locator(".status-text")).toHaveText('No calendar named "Mixotype" found.');
  await setSettings({ knownCalendars: ["Birthdays", "Mixotype"] });
  await expect(status).toBeHidden();
});

test("lastError from the page is shown when the sidebar list matches", async ({ page, extensionId, setSettings }) => {
  await setSettings({
    preferredCalendarName: "Work",
    knownCalendars: ["Work"],
    knownCalendarsUpdatedAt: 1,
    lastError: { type: "no-such-calendar", name: "Work", at: 1 },
  });
  await page.goto(popupUrl(extensionId));
  await expect(page.locator("#calendar-status .status-text")).toHaveText(
    'Last time, no calendar named "Work" was found in the event\'s calendar list.'
  );
});

test("\"It's not working?\" toggles the troubleshooting panel", async ({ page, extensionId }) => {
  await page.goto(popupUrl(extensionId));
  const toggle = page.getByRole("button", { name: "It's not working?" });
  const panel = page.locator("#help-panel");
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(panel.locator("li")).toHaveCount(6);
  await expect(panel).toContainText("Load unpacked must point at the extension folder, not the project root.");
  await expect(panel).toContainText("click reload on the extension in chrome://extensions, then refresh the Google Calendar tab");
  await expect(panel).not.toContainText(/applescript|apple events/i);

  await toggle.click();
  await expect(panel).toBeHidden();
  expect(page.pageErrors).toEqual([]);
});
