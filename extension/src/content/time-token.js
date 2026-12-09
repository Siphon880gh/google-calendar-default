// "@time" token detection for event titles, e.g. "Lunch @12pm", "@3:15 pm".
// The token only triggers notifications: it never changes the start time and
// is never removed from the title.
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  // "@" not preceded by a letter/digit/underscore (so emails and "me@12pm" don't
  // count), hour 1-12, optional :MM (00-59), optional space, am/pm.
  const TIME_TOKEN = /(?:^|[^\p{L}\p{N}_])@(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s?[ap]m(?![\p{L}\p{N}_])/iu;

  function hasTimeToken(title) {
    return typeof title === "string" && TIME_TOKEN.test(title);
  }

  // The token text, lower-cased without spaces ("@3:15pm"), or null. Used to
  // notice when the user changes the token (e.g. @12pm -> @1pm).
  function getTimeToken(title) {
    if (typeof title !== "string") return null;
    const m = title.match(TIME_TOKEN);
    if (!m) return null;
    return m[0].slice(m[0].indexOf("@")).replace(/\s/g, "").toLowerCase();
  }

  const api = { hasTimeToken, getTimeToken, TIME_TOKEN };
  GCD.timeToken = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
