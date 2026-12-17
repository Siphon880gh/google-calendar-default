// Regenerates the README screenshots from the local Google Calendar fixture
// with the real unpacked extension loaded.  Usage: npm run screenshots
const path = require("node:path");
const fs = require("node:fs");
const { launchWithExtension, CALENDAR_URL } = require("../tests/e2e/helpers");

const OUT = path.resolve(__dirname, "../docs/screenshots");

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const ext = await launchWithExtension({ viewport: { width: 1100, height: 620 }, deviceScaleFactor: 2 });
  const { context, extensionId, setSettings } = ext;
  try {
    // 1. Popup: calendar name + on/off switch.
    await setSettings({
      knownCalendars: ["Weng Fei Fung", "Work", "Family", "Gym"],
      knownCalendarsUpdatedAt: Date.now(),
    });
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 300, height: 600 });
    await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
    await popup.getByLabel("Preferred calendar name").fill("Wrk");
    await popup.getByRole("switch").check();
    await popup.locator("#calendar-status.status-warning").waitFor();
    await popup.getByRole("button", { name: "It's not working?" }).click();
    await popup.locator("#help-panel").waitFor();
    await popup.locator(".popup").screenshot({ path: path.join(OUT, "popup.png") });
    await popup.close();
    await setSettings({ enabled: true, preferredCalendarName: "Work" });

    const page = await context.newPage();

    // 2. Quick-create popup with the preferred calendar auto-selected.
    await page.goto(CALENDAR_URL);
    await page.getByRole("gridcell", { name: "Wednesday, December 9, 12 PM" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Add title" }).fill("Project planning");
    // Real quick-create keeps the Calendar combobox behind a collapsed summary
    // row; the extension expands it, so wait for the visible combobox.
    await dialog.getByRole("combobox", { name: "Calendar" }).filter({ hasText: "Work" }).waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, "quick-create.png") });

    // 3. Full event details page (Create button) with the calendar auto-selected.
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Create" }).click();
    const main = page.getByRole("main");
    await main.getByRole("combobox", { name: "Calendar" }).filter({ hasText: "Work" }).waitFor();
    await main.getByRole("textbox", { name: "Title" }).fill("Design review");
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, "full-event-page.png") });

    // 4. Title starting with "12pm": the default 1-hour and 10-minute notifications added.
    await main.getByRole("textbox", { name: "Title" }).fill("12pm Lunch with Sam");
    await main.getByRole("textbox", { name: "Title" }).blur(); // the sync runs when the title loses focus
    await page.locator('ul[aria-label="Notifications"] > li[aria-label="10 minutes before"]').waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, "at-time-notifications.png") });
  } finally {
    await context.close();
  }
  console.log(`Screenshots saved to ${path.relative(process.cwd(), OUT)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
