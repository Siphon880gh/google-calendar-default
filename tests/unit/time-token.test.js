const test = require("node:test");
const assert = require("node:assert/strict");
const { hasTimeToken, getTimeToken, getTokenMinutes, normalizeMode } = require("../../extension/src/content/time-token.js");

// ---- TIME mode (default): a plain time at the START of the title -----------
const timeYes = [
  "12pm",
  "9am",
  "12:30pm",
  "3:15 pm",
  "9AM",
  "3:15 Pm",
  "12pm Lunch with Sam",
  "9am Call",
  "  10am Standup  ",
  "9am then 3pm",
  "11am) review",
  "2pm-meeting",
  "2pm_meeting",
  "2pm: notes",
  "2pm, later",
  "2 pm standup",
  // a leading @ is also accepted in TIME mode
  "@12pm",
  "@2pm Lunch",
  "  @9am Call",
];

const timeNo = [
  "Lunch",
  "pm",
  "25pm",
  "0pm",
  "13am",
  "12:75pm",
  "12pmish",
  "12",
  "12 people",
  "12pm2",
  "2pmlunch",
  "Lunch 12pm",
  "Lunch 2pm",
  "Lunch @12pm",
  "(@11am) review",
  "me@12pm",
  "email@domain.com",
  "@",
  "@pm",
  "@ 12pm",
  "",
  null,
  undefined,
  42,
];

for (const title of timeYes) {
  test(`TIME mode, token found: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title, "time"), true));
}
for (const title of timeNo) {
  test(`TIME mode, no token: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title, "time"), false));
}

test("no mode given means TIME mode (the default)", () => {
  assert.equal(hasTimeToken("2pm Lunch"), true);
  assert.equal(hasTimeToken("@2pm Lunch"), true);
  assert.equal(hasTimeToken("Lunch 2pm"), false);
  assert.equal(normalizeMode(undefined), "time");
  assert.equal(normalizeMode("bogus"), "time");
  assert.equal(normalizeMode("atTime"), "atTime");
});

// ---- @TIME mode: the original behaviour -----------------------------------
const atYes = [
  "@12pm",
  "@9am",
  "@12:30pm",
  "@3:15 pm",
  "@9AM",
  "Lunch @12pm with Sam",
  "Call @9am",
  "  Standup @10am  ",
  "(@11am) review",
];
const atNo = ["12pm", "2pm Lunch", "Lunch 2pm", "Lunch 12pm", "2pm", "@", "@pm", "@ 12pm", "@25pm", "@12pmish", "me@12pm", "name@12pm", ""];

for (const title of atYes) {
  test(`@TIME mode, token found: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title, "atTime"), true));
}
for (const title of atNo) {
  test(`@TIME mode, no token: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title, "atTime"), false));
}

test("getTimeToken returns the normalised time (without @), or null", () => {
  assert.equal(getTimeToken("12pm Lunch with Sam", "time"), "12pm");
  assert.equal(getTimeToken("3:15 PM Dentist", "time"), "3:15pm");
  assert.equal(getTimeToken("2pm-meeting", "time"), "2pm");
  assert.equal(getTimeToken("  10am Standup", "time"), "10am");
  assert.equal(getTimeToken("@12pm Lunch", "time"), "12pm");
  assert.equal(getTimeToken("Lunch @12pm with Sam", "atTime"), "12pm");
  assert.equal(getTimeToken("Dentist @3:15 PM", "atTime"), "3:15pm");
  assert.equal(getTimeToken("Lunch 12pm", "time"), null);
  assert.equal(getTimeToken("Lunch 12pm", "atTime"), null);
  assert.equal(getTimeToken(undefined, "time"), null);
});

test("getTokenMinutes gives minutes after midnight in both modes", () => {
  assert.equal(getTokenMinutes("11am Team", "time"), 660);
  assert.equal(getTokenMinutes("12am", "time"), 0);
  assert.equal(getTokenMinutes("12pm", "time"), 720);
  assert.equal(getTokenMinutes("3:15 PM Dentist", "time"), 915);
  assert.equal(getTokenMinutes("12:30am", "time"), 30);
  assert.equal(getTokenMinutes("Team @11am", "atTime"), 660);
  assert.equal(getTokenMinutes("@12:30am", "atTime"), 30);
  assert.equal(getTokenMinutes("no token", "time"), null);
});
