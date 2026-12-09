const test = require("node:test");
const assert = require("node:assert/strict");
const settings = require("../../extension/src/shared/settings.js");

function memoryArea(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(keys) {
      const list = Array.isArray(keys) ? keys : typeof keys === "object" ? Object.keys(keys) : [keys];
      const out = typeof keys === "object" && !Array.isArray(keys) ? { ...keys } : {};
      for (const k of list) if (k in data) out[k] = data[k];
      return out;
    },
    async set(obj) {
      Object.assign(data, obj);
    },
  };
}

test("known calendars are not seen before the sidebar is read", async () => {
  assert.deepEqual(await settings.getKnownCalendars(memoryArea()), { seen: false, names: [], updatedAt: null });
});

test("saving sidebar names trims, drops empties and duplicates", async () => {
  const area = memoryArea();
  assert.equal(await settings.saveKnownCalendars([" PERSONAL ", "Birthdays", "personal", "", 3], area, 100), true);
  assert.deepEqual(await settings.getKnownCalendars(area), {
    seen: true,
    names: ["PERSONAL", "Birthdays"],
    updatedAt: 100,
  });
});

test("unchanged list is not written again; empty list keeps the last one", async () => {
  const area = memoryArea();
  await settings.saveKnownCalendars(["A", "B"], area, 100);
  assert.equal(await settings.saveKnownCalendars(["A", "B"], area, 200), false);
  assert.equal(await settings.saveKnownCalendars([], area, 300), false);
  assert.equal((await settings.getKnownCalendars(area)).updatedAt, 100);
  assert.equal(await settings.saveKnownCalendars(["A", "B", "C"], area, 400), true);
  assert.equal((await settings.getKnownCalendars(area)).updatedAt, 400);
});

test("lastError is stored and cleared", async () => {
  const area = memoryArea();
  assert.equal(await settings.getLastError(area), null);
  await settings.setLastError({ type: "no-such-calendar", name: "School" }, area, 5);
  assert.deepEqual(await settings.getLastError(area), { type: "no-such-calendar", name: "School", at: 5 });
  await settings.setLastError(null, area);
  assert.equal(await settings.getLastError(area), null);
});
