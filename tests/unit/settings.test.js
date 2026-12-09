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
