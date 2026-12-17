// Time token detection for event titles. Two styles, chosen in the popup:
//   "time"   (default): a plain time anywhere in the title, e.g. "Lunch 2pm",
//            "11am Offsite", "Dentist 3:15 pm". An "@time" such as "@2pm" also
//            counts in this style (harmless: it still names a time).
//   "atTime": the original "@time" token, e.g. "Lunch @12pm", "@3:15 pm".
// The token only triggers notifications: it never changes the start time and
// is never removed from the title.
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  const MODES = Object.freeze(["time", "atTime"]);
  const DEFAULT_MODE = "time";

  // Hour 1-12, optional :MM (00-59), optional space, am/pm (required, so plain
  // numbers like "Room 12" or "3 people" never match).
  const TIME = "(?:1[0-2]|0?[1-9])(?::[0-5]\\d)?\\s?[ap]m";

  // "@" not preceded by a letter/digit/underscore (so emails and "me@12pm" don't
  // count).
  const AT_TIME_TOKEN = new RegExp(`(?:^|[^\\p{L}\\p{N}_])@${TIME}(?![\\p{L}\\p{N}_])`, "iu");

  // Standalone time word: not glued to a letter, digit or underscore on either
  // side ("2pm2", "x2pm" don't count). An optional "@" right before the time is
  // allowed, unless that "@" is glued to a word ("me@12pm" doesn't count).
  const PLAIN_TIME_TOKEN = new RegExp(
    `(?:^|[^\\p{L}\\p{N}_@]|[^\\p{L}\\p{N}_]@|^@)${TIME}(?![\\p{L}\\p{N}_])`,
    "iu"
  );

  function normalizeMode(mode) {
    return MODES.includes(mode) ? mode : DEFAULT_MODE;
  }

  function patternFor(mode) {
    return normalizeMode(mode) === "atTime" ? AT_TIME_TOKEN : PLAIN_TIME_TOKEN;
  }

  // The matched time, or null. match[0] may include a leading separator.
  function findMatch(title, mode) {
    if (typeof title !== "string") return null;
    const m = title.match(patternFor(mode));
    if (!m) return null;
    const t = m[0].match(/\d[\s\S]*$/);
    return t ? t[0].replace(/\s/g, "").toLowerCase() : null;
  }

  function hasTimeToken(title, mode) {
    return findMatch(title, mode) !== null;
  }

  // The time text, lower-cased without spaces ("3:15pm"), or null. The "@" is
  // dropped so "2pm" and "@2pm" are the same token. Used to notice when the
  // user changes the time (e.g. 12pm -> 1pm).
  function getTimeToken(title, mode) {
    return findMatch(title, mode);
  }

  // Minutes after midnight that the time names ("11am" -> 660, "12am" -> 0,
  // "3:15 pm" -> 915), or null. For all-day events the notification clock
  // times are computed from this.
  function getTokenMinutes(title, mode) {
    const t = findMatch(title, mode);
    if (!t) return null;
    const parts = t.match(/^(\d{1,2})(?::(\d{2}))?([ap])m$/);
    if (!parts) return null;
    const hour = parseInt(parts[1], 10) % 12;
    return (hour + (parts[3] === "p" ? 12 : 0)) * 60 + (parts[2] ? parseInt(parts[2], 10) : 0);
  }

  const api = { MODES, DEFAULT_MODE, normalizeMode, hasTimeToken, getTimeToken, getTokenMinutes, TIME_TOKEN: AT_TIME_TOKEN, PLAIN_TIME_TOKEN };
  GCD.timeToken = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
