// Pure calendar-name matching. No DOM access.
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  // Trim, collapse internal whitespace, lowercase.
  function normalizeName(value) {
    if (typeof value !== "string") return "";
    return value.replace(/\s+/g, " ").trim().toLowerCase();
  }

  function namesEqual(a, b) {
    const na = normalizeName(a);
    return na !== "" && na === normalizeName(b);
  }

  // options: Array<{ element, text }>. Returns the first whole-name match or null.
  function findMatchingOption(preferredName, options) {
    const wanted = normalizeName(preferredName);
    if (!wanted || !Array.isArray(options)) return null;
    for (const option of options) {
      if (option && normalizeName(option.text) === wanted) return option;
    }
    return null;
  }

  const api = { normalizeName, namesEqual, findMatchingOption };
  GCD.matcher = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
