const test = require("node:test");
const assert = require("node:assert/strict");
const { toMinutes, parseNotificationText, missingTargets, TARGETS } = require("../../extension/src/content/notifications.js");

const row = (method, amount, unit) => ({ method, amount, unit, text: "" });
const minutesOf = (targets) => targets.map((t) => t.minutes);

test("default targets are 1 hour and 10 minutes before", () => {
  assert.deepEqual(minutesOf(TARGETS), [60, 10]);
});

test("toMinutes handles singular and plural units", () => {
  assert.equal(toMinutes(1, "hours"), 60);
  assert.equal(toMinutes(1, "hour"), 60);
  assert.equal(toMinutes(5, "minutes"), 5);
  assert.equal(toMinutes(1, "day"), 1440);
  assert.equal(toMinutes(2, "weeks"), 20160);
  assert.equal(toMinutes(3, "fortnights"), null);
});

test("parseNotificationText reads row text", () => {
  assert.equal(parseNotificationText("1 hour before"), 60);
  assert.equal(parseNotificationText("60 minutes before"), 60);
  assert.equal(parseNotificationText("5 minutes before"), 5);
  assert.equal(parseNotificationText("1 day before at 9am"), 1440);
  assert.equal(parseNotificationText("No notification"), null);
});

test("nothing present: both targets missing", () => {
  assert.deepEqual(minutesOf(missingTargets([])), [60, 10]);
  assert.deepEqual(minutesOf(missingTargets([row("notification", 30, "minutes")])), [60, 10]);
});

test("one present: only the other is missing", () => {
  assert.deepEqual(minutesOf(missingTargets([row("notification", 1, "hours")])), [10]);
  assert.deepEqual(minutesOf(missingTargets([row("notification", 10, "minutes")])), [60]);
});

test("60 minutes counts as 1 hour", () => {
  assert.deepEqual(
    minutesOf(missingTargets([row("notification", 60, "minutes"), row("notification", 10, "minutes")])),
    []
  );
});

test("email rows do not satisfy a target", () => {
  assert.deepEqual(minutesOf(missingTargets([row("email", 1, "hours"), row("email", 10, "minutes")])), [60, 10]);
});

test("unrelated rows are not confused with targets", () => {
  assert.deepEqual(
    minutesOf(missingTargets([row("notification", 1, "days"), row("notification", 5, "minutes")])),
    [60, 10]
  );
});

test("text-only rows are parsed as a fallback", () => {
  const rows = [
    { method: null, amount: null, unit: null, text: "1 hour before" },
    { method: null, amount: null, unit: null, text: "10 minutes before, as email" },
  ];
  assert.deepEqual(minutesOf(missingTargets(rows)), [10]);
});

test("rowInfo falls back to the row's aria-label (real Calendar)", () => {
  const { rowInfo } = require("../../extension/src/content/notifications.js");
  assert.deepEqual(rowInfo({ method: "notification", amount: null, unit: null, label: "1 hour before", text: "" }), {
    method: "notification",
    minutes: 60,
  });
  assert.equal(rowInfo({ method: "notification", amount: 10, unit: "minutes", label: "30 minutes before", text: "" }).minutes, 10);
});

test("toTargets converts the configured list; null means defaults, [] means none", () => {
  const { toTargets } = require("../../extension/src/content/notifications.js");
  assert.deepEqual(minutesOf(toTargets(null)), [60, 10]);
  assert.deepEqual(minutesOf(toTargets(undefined)), [60, 10]);
  assert.deepEqual(toTargets([]), []);
  assert.deepEqual(
    toTargets([{ amount: 2, unit: "hours" }, { amount: 120, unit: "minutes" }, { amount: 15, unit: "minutes" }, { amount: 0, unit: "minutes" }, { amount: 1, unit: "days" }]),
    [
      { minutes: 120, amount: 2, unit: "hours" },
      { minutes: 15, amount: 15, unit: "minutes" },
    ]
  );
});

test("missingTargets honours a configured list", () => {
  const { toTargets } = require("../../extension/src/content/notifications.js");
  const targets = toTargets([{ amount: 30, unit: "minutes" }]);
  assert.deepEqual(minutesOf(missingTargets([row("notification", 1, "hours"), row("notification", 10, "minutes")], targets)), [30]);
  assert.deepEqual(minutesOf(missingTargets([row("notification", 30, "minutes")], targets)), []);
});
