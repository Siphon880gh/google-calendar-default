const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeName, namesEqual, findMatchingOption } = require("../../extension/src/content/matcher.js");

const opts = (...names) => names.map((text, i) => ({ element: { id: i }, text }));

test("normalizeName trims, collapses whitespace and lowercases", () => {
  assert.equal(normalizeName("  Work   Stuff \n"), "work stuff");
  assert.equal(normalizeName(null), "");
});

test("exact match", () => {
  assert.equal(findMatchingOption("Work", opts("Weng", "Work", "Family")).text, "Work");
});

test("case differences match", () => {
  assert.equal(findMatchingOption("wORk", opts("Weng", "Work")).text, "Work");
});

test("surrounding and extra whitespace match", () => {
  assert.equal(findMatchingOption("  Team   Events ", opts("Team Events")).text, "Team Events");
});

test("no match returns null", () => {
  assert.equal(findMatchingOption("School", opts("Weng", "Work")), null);
});

test("empty preferred name returns null", () => {
  assert.equal(findMatchingOption("", opts("Weng")), null);
  assert.equal(findMatchingOption("   ", opts("Weng")), null);
});

test("duplicates: first wins", () => {
  const options = opts("Work", "work");
  assert.equal(findMatchingOption("WORK", options), options[0]);
});

test("partial names do not match", () => {
  assert.equal(findMatchingOption("Wor", opts("Work")), null);
  assert.equal(findMatchingOption("Work", opts("Work Travel")), null);
});

test("namesEqual ignores case and whitespace but not empty", () => {
  assert.equal(namesEqual(" Work ", "work"), true);
  assert.equal(namesEqual("", ""), false);
});
