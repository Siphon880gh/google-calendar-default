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

  const api = { hasTimeToken, TIME_TOKEN };
  GCD.timeToken = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
