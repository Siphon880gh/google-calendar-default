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
