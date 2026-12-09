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

test("planSync keeps configured rows, removes extras and duplicates, adds missing", () => {
  const { planSync } = require("../../extension/src/content/notifications.js");
  const mk = (method, amount, unit) => ({ method, amount, unit, label: "", text: "" });
  // [30 min, 1 hour, 60 min (dup), 10 min]
  let plan = planSync([mk("notification", 30, "minutes"), mk("notification", 1, "hours"), mk("notification", 60, "minutes"), mk("notification", 10, "minutes")]);
  assert.deepEqual(plan.remove, [0, 2]);
  assert.deepEqual(plan.missing, []);
  // nothing there: everything missing, nothing to remove
  plan = planSync([]);
  assert.deepEqual(plan.remove, []);
  assert.deepEqual(minutesOf(plan.missing), [60, 10]);
  // mixed units: 2 hours and 1 day go, 1 hour stays, 10 minutes is added
  plan = planSync([mk("notification", 2, "hours"), mk("notification", 1, "days"), mk("notification", 1, "hours")]);
  assert.deepEqual(plan.remove, [0, 1]);
  assert.deepEqual(minutesOf(plan.missing), [10]);
});

test("planSync never removes email rows or rows it cannot read", () => {
  const { planSync } = require("../../extension/src/content/notifications.js");
  const plan = planSync([
    { method: "email", amount: 30, unit: "minutes", label: "", text: "" },
    { method: "notification", amount: null, unit: null, label: "", text: "custom" },
    { method: null, amount: null, unit: null, label: "5 minutes before, as email", text: "" },
  ]);
  assert.deepEqual(plan.remove, []);
  assert.deepEqual(minutesOf(plan.missing), [60, 10]);
});

test("planSync reads rows from the aria-label when the inputs are not found", () => {
  const { planSync } = require("../../extension/src/content/notifications.js");
  const plan = planSync([
    { method: null, amount: null, unit: null, label: "1 hour before", text: "" },
    { method: null, amount: null, unit: null, label: "45 minutes before", text: "" },
  ]);
  assert.deepEqual(plan.remove, [1]);
  assert.deepEqual(minutesOf(plan.missing), [10]);
});

test("planSync honours a configured list", () => {
  const { planSync, toTargets } = require("../../extension/src/content/notifications.js");
  const plan = planSync([{ method: "notification", amount: 10, unit: "minutes", label: "", text: "" }], toTargets([{ amount: 30, unit: "minutes" }]));
  assert.deepEqual(plan.remove, [0]);
  assert.deepEqual(minutesOf(plan.missing), [30]);
  assert.deepEqual(planSync([{ method: "notification", amount: 10, unit: "minutes", label: "", text: "" }], []).remove, [0]);
});

test("parseClock and formatClock round-trip real Calendar clock text", () => {
  const { parseClock, formatClock } = require("../../extension/src/content/notifications.js");
  assert.equal(parseClock("9:00am"), 540);
  assert.equal(parseClock("10:50 PM"), 1370);
  assert.equal(parseClock("12am"), 0);
  assert.equal(parseClock("12:30pm"), 750);
  assert.equal(parseClock("13:00"), null);
  assert.equal(parseClock(""), null);
  assert.equal(formatClock(600), "10:00am");
  assert.equal(formatClock(650), "10:50am");
  assert.equal(formatClock(0), "12:00am");
  assert.equal(formatClock(720), "12:00pm");
  assert.equal(formatClock(1380), "11:00pm");
  for (const m of [0, 5, 540, 719, 720, 1439]) assert.equal(parseClock(formatClock(m)), m);
});

test("all-day targets: @11am with 1 hour and 10 minutes -> 0 days before at 10:00am / 10:50am", () => {
  const { toAllDayTargets, formatClock } = require("../../extension/src/content/notifications.js");
  const t = toAllDayTargets(null, 11 * 60);
  assert.deepEqual(t.map((x) => [x.days, formatClock(x.time)]), [[0, "10:00am"], [0, "10:50am"]]);
  assert.deepEqual(t.map((x) => x.minutes), [-600, -650]);
  assert.ok(t.every((x) => x.allDay));
});

test("all-day targets: an offset that crosses midnight uses 1 day before", () => {
  const { toAllDayTargets, formatClock } = require("../../extension/src/content/notifications.js");
  // @12:30am, 1 hour before = 11:30pm the day before; 10 minutes before = 12:20am same day
  const t = toAllDayTargets(null, 30);
  assert.deepEqual(t.map((x) => [x.days, formatClock(x.time)]), [[1, "11:30pm"], [0, "12:20am"]]);
  // @12am: 10 minutes before = 11:50pm the day before
  const t2 = toAllDayTargets([{ amount: 10, unit: "minutes" }], 0);
  assert.deepEqual(t2.map((x) => [x.days, formatClock(x.time)]), [[1, "11:50pm"]]);
  // 2 hours before @1am crosses too
  assert.deepEqual(toAllDayTargets([{ amount: 2, unit: "hours" }], 60).map((x) => [x.days, formatClock(x.time)]), [[1, "11:00pm"]]);
  assert.deepEqual(toAllDayTargets(null, null), []);
});

test("all-day rows are read as days + clock time (labels are ignored)", () => {
  const { rowInfo, toAllDayTargets, planSync } = require("../../extension/src/content/notifications.js");
  const row = (amount, unit, time, label = "") => ({ method: "notification", amount, unit, time, label, text: "" });
  // 0 days at 10:00am == key -600
  assert.equal(rowInfo(row(0, "days", "10:00am")).minutes, -600);
  // 1 day before at 11:00pm == 1440 - 1380 = 60 (fires at 11pm the day before)
  assert.equal(rowInfo(row(1, "days", "11:00pm")).minutes, 60);
  // a stale label doesn't matter
  assert.equal(rowInfo(row(0, "days", "10:00am", "10 days before at 9am")).minutes, -600);
  // label-only all-day row (inputs unreadable) is not guessed at
  assert.equal(rowInfo({ method: "notification", amount: null, unit: null, time: null, label: "10 days before at 9am", text: "" }).minutes, null);
  // matching, extra and missing
  const targets = toAllDayTargets(null, 11 * 60);
  const plan = planSync([row(0, "days", "10:00am"), row(1, "days", "9:00am"), row(0, "days", "10:00am")], targets);
  assert.deepEqual(plan.remove, [1, 2]);
  assert.deepEqual(plan.missing.map((x) => x.minutes), [-650]);
});
