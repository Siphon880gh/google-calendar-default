// The one place the extension writes to the console. Content scripts call
// GCD.log.warn(...) instead of console.warn(...) directly, so logging stays in
// a single spot (and console use doesn't spread through the code).
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  function warn(...args) {
    console.warn(...args);
  }

  const api = { warn };
  GCD.log = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
