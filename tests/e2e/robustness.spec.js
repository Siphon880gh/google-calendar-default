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

test("extension reload (context invalidated) bails quietly with no warning", async ({ page }) => {
  const path = require("node:path");
  const { EXTENSION_PATH } = require("./helpers");
  await page.goto(NEW_EVENT_URL);
  // Simulate an extension context that starts valid and then gets invalidated
  // (as happens when the extension is reloaded while a Calendar tab stays open).
  await page.evaluate(() => {
    window.__ctxValid = true;
    const err = () => Promise.reject(new Error("Extension context invalidated."));
    window.chrome = {
      runtime: {
        get id() {
          return window.__ctxValid ? "fake-ext-id" : undefined;
        },
      },
      storage: {
        local: {
          get: () => (window.__ctxValid ? Promise.resolve({ enabled: true, preferredCalendarName: "Work" }) : err()),
          set: () => (window.__ctxValid ? Promise.resolve() : err()),
        },
        onChanged: { addListener: () => {}, removeListener: () => {} },
      },
    };
  });
  const scripts = [
    "src/shared/settings.js",
    "src/shared/log.js",
    "src/content/matcher.js",
    "src/content/time-token.js",
    "src/content/selectors.js",
    "src/content/actions.js",
    "src/content/lock.js",
    "src/content/apply.js",
    "src/content/notifications.js",
    "src/content/content.js",
  ];
  for (const s of scripts) await page.addScriptTag({ path: path.join(EXTENSION_PATH, s) });
  await page.waitForTimeout(300);
  // Now invalidate the context and trigger DOM mutations + title blur.
  await page.evaluate(() => {
    window.__ctxValid = false;
    document.body.append(document.createElement("span"));
    const title = document.querySelector('input[aria-label="Title"]');
    if (title) {
      title.value = "12pm Lunch";
      title.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    }
  });
  await page.waitForTimeout(400);
  expect(page.warnings.filter((w) => w.includes("Extension context invalidated"))).toEqual([]);
  expect(page.warnings.filter((w) => w.includes("Skipped this event form"))).toEqual([]);
  expect(page.pageErrors).toEqual([]);
});
