const test = require("node:test");
const assert = require("node:assert/strict");
const { hasTimeToken } = require("../../extension/src/content/time-token.js");

const yes = [
  "@12pm",
  "@9am",
  "@12:30pm",
  "@3:15 pm",
  "@9AM",
  "@3:15 Pm",
  "Lunch @12pm with Sam",
  "Call @9am",
  "  Standup @10am  ",
  "A @9am B @3pm",
  "(@11am) review",
];

const no = [
  "Lunch",
  "@",
  "@pm",
  "@ 12pm",
  "@25pm",
  "@0pm",
  "@13am",
  "@12:75pm",
  "@12:3pm",
  "@12pmish",
  "@12",
  "me@12pm",
  "email@domain.com",
  "12pm",
  "",
  null,
  undefined,
  42,
];

for (const title of yes) {
  test(`token found: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title), true));
}

for (const title of no) {
  test(`no token: ${JSON.stringify(title)}`, () => assert.equal(hasTimeToken(title), false));
}

test("getTimeToken returns a normalised token, or null", () => {
  const { getTimeToken } = require("../../extension/src/content/time-token.js");
  assert.equal(getTimeToken("Lunch @12pm with Sam"), "@12pm");
  assert.equal(getTimeToken("Dentist @3:15 PM"), "@3:15pm");
  assert.equal(getTimeToken("A @9am B @3pm"), "@9am");
  assert.equal(getTimeToken("me@12pm.com"), null);
  assert.equal(getTimeToken("no token"), null);
  assert.equal(getTimeToken(undefined), null);
});

test("getTokenMinutes gives minutes after midnight", () => {
  const { getTokenMinutes } = require("../../extension/src/content/time-token.js");
  assert.equal(getTokenMinutes("Team @11am"), 660);
  assert.equal(getTokenMinutes("@12am"), 0);
  assert.equal(getTokenMinutes("@12pm"), 720);
  assert.equal(getTokenMinutes("Dentist @3:15 PM"), 915);
  assert.equal(getTokenMinutes("@12:30am"), 30);
  assert.equal(getTokenMinutes("no token"), null);
});
