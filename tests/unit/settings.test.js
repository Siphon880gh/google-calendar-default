const test = require("node:test");
const assert = require("node:assert/strict");
const settings = require("../../extension/src/shared/settings.js");

function memoryArea(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(defaults) {
      return { ...defaults, ...data };
    },
    async set(obj) {
      Object.assign(data, obj);
    },
  };
}

test("defaults are disabled with an empty calendar name", async () => {
  assert.deepEqual(settings.DEFAULTS, { preferredCalendarName: "", enabled: false });
  assert.deepEqual(await settings.getSettings(memoryArea()), { preferredCalendarName: "", enabled: false });
});

test("storage keys are stable", () => {
  assert.equal(settings.KEYS.preferredCalendarName, "preferredCalendarName");
  assert.equal(settings.KEYS.enabled, "enabled");
});

test("saveSettings stores only known, well-typed keys", async () => {
  const area = memoryArea();
  await settings.saveSettings({ preferredCalendarName: "Work", enabled: true, extra: 1 }, area);
  assert.deepEqual(area.data, { preferredCalendarName: "Work", enabled: true });
  await settings.saveSettings({ enabled: "yes" }, area);
  assert.equal(area.data.enabled, true);
});

test("normalizeSettings coerces bad values to defaults", () => {
  assert.deepEqual(settings.normalizeSettings({ preferredCalendarName: 5, enabled: "true" }), {
    preferredCalendarName: "",
    enabled: false,
  });
});

test("onSettingsChanged fires for local changes to our keys only", async () => {
  const area = memoryArea({ preferredCalendarName: "Gym", enabled: true });
  let listener;
  const events = { addListener: (l) => (listener = l), removeListener: () => {} };
  const calls = [];
  settings.onSettingsChanged((s) => calls.push(s), events, area);
  listener({ other: {} }, "local");
  listener({ enabled: {} }, "sync");
  listener({ enabled: {} }, "local");
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(calls, [{ preferredCalendarName: "Gym", enabled: true }]);
});

test("@time notifications default to 1 hour and 10 minutes when nothing is stored", async () => {
  assert.deepEqual(await settings.getAtTimeNotifications(memoryArea()), [
    { amount: 1, unit: "hours" },
    { amount: 10, unit: "minutes" },
  ]);
});

test("saved @time notifications round-trip; an empty list stays empty", async () => {
  const area = memoryArea();
  assert.equal(await settings.saveAtTimeNotifications([{ amount: 30, unit: "minutes" }], area), true);
  assert.deepEqual(await settings.getAtTimeNotifications(area), [{ amount: 30, unit: "minutes" }]);
  await settings.saveAtTimeNotifications([], area);
  assert.deepEqual(await settings.getAtTimeNotifications(area), []);
});

test("normalizeAtTimeNotifications drops invalid entries and duplicates", () => {
  assert.equal(settings.normalizeAtTimeNotifications(undefined), null);
  assert.equal(settings.normalizeAtTimeNotifications("1 hour"), null);
  assert.deepEqual(
    settings.normalizeAtTimeNotifications([
      { amount: "60", unit: "Minutes" },
      { amount: 1, unit: "hour" },
      { amount: 0, unit: "hours" },
      { amount: 2.5, unit: "hours" },
      { amount: 3, unit: "days" },
      null,
      { amount: 10, unit: "minutes" },
    ]),
    [
      { amount: 60, unit: "minutes" },
      { amount: 10, unit: "minutes" },
    ]
  );
});

test("time token style defaults to TIME when nothing is stored", async () => {
  assert.equal(await settings.getTimeTokenStyle(memoryArea()), "time");
  assert.equal(settings.normalizeTimeTokenStyle("bogus"), "time");
  assert.equal(settings.normalizeTimeTokenStyle("atTime"), "atTime");
});

test("time token style round-trips; invalid values are not saved", async () => {
  const area = memoryArea();
  assert.equal(await settings.saveTimeTokenStyle("atTime", area), true);
  assert.equal(await settings.getTimeTokenStyle(area), "atTime");
  assert.equal(await settings.saveTimeTokenStyle("time", area), true);
  assert.equal(await settings.getTimeTokenStyle(area), "time");
  assert.equal(await settings.saveTimeTokenStyle("nope", area), false);
  assert.equal(await settings.getTimeTokenStyle(area), "time");
  area.data.timeTokenStyle = 7;
  assert.equal(await settings.getTimeTokenStyle(area), "time");
});
