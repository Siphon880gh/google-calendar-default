// Shared Playwright fixtures: launches Chromium with the unpacked extension and
// serves the local Google Calendar fixture for every https://calendar.google.com
// request, so tests need no network and no Google sign-in.
const path = require("node:path");
const fs = require("node:fs");
const { test: base, expect, chromium } = require("@playwright/test");

const EXTENSION_PATH = path.resolve(__dirname, "../../extension");
const FIXTURE_PATH = path.resolve(__dirname, "../fixtures/calendar.html");
const CALENDAR_URL = "https://calendar.google.com/calendar/u/0/r/week";
const NEW_EVENT_URL = "https://calendar.google.com/calendar/u/0/r/eventedit";
const EXISTING_EVENT_URL = "https://calendar.google.com/calendar/u/0/r/eventedit/ZXhpc3RpbmctZXZlbnQ";

async function launchWithExtension(options = {}) {
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    ...options,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
    ],
  });
  await context.route("https://calendar.google.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: fs.readFileSync(FIXTURE_PATH, "utf8"),
    })
  );
  let [serviceWorker] = context.serviceWorkers();
  if (!serviceWorker) serviceWorker = await context.waitForEvent("serviceworker");
  const extensionId = new URL(serviceWorker.url()).host;
  const setSettings = (settings) =>
    serviceWorker.evaluate((s) => chrome.storage.local.set(s), settings);
  const getSettings = () => serviceWorker.evaluate(() => chrome.storage.local.get(null));
  return { context, serviceWorker, extensionId, setSettings, getSettings };
}

const test = base.extend({
  ext: async ({}, use) => {
    const ext = await launchWithExtension();
    await use(ext);
    await ext.context.close();
  },
  context: async ({ ext }, use) => use(ext.context),
  extensionId: async ({ ext }, use) => use(ext.extensionId),
  setSettings: async ({ ext }, use) => use(ext.setSettings),
  getSettings: async ({ ext }, use) => use(ext.getSettings),
  page: async ({ context }, use) => {
    const page = await context.newPage();
    const pageErrors = [];
    const warnings = [];
    page.on("pageerror", (err) => pageErrors.push(err));
    page.on("console", (msg) => {
      if (msg.type() === "warning") warnings.push(msg.text());
      if (msg.type() === "error") pageErrors.push(new Error(msg.text()));
    });
    page.pageErrors = pageErrors;
    page.warnings = warnings;
    await use(page);
  },
});

module.exports = {
  test,
  expect,
  launchWithExtension,
  EXTENSION_PATH,
  CALENDAR_URL,
  NEW_EVENT_URL,
  EXISTING_EVENT_URL,
};
