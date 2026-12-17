// Settings shared by the popup and the content script.
// Stored in chrome.storage.local:
//   preferredCalendarName: string  (calendar to pre-select for new events)
//   enabled: boolean               (master on/off switch for the extension)
//   knownCalendars: string[]       (names read from Calendar's left sidebar)
//   knownCalendarsUpdatedAt: number (ms timestamp of the last sidebar read)
//   lastError: { type, name, at }  (e.g. type "no-such-calendar")
//   atTimeNotifications: [{ amount: number, unit: "minutes" | "hours" }]
//                                  (notifications added for "@time" titles;
//                                   missing = defaults 1 hour + 10 minutes)
//   timeTokenStyle: "time" | "atTime" (title time style; missing = "time")
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  const KEYS = Object.freeze({
    preferredCalendarName: "preferredCalendarName",
    enabled: "enabled",
    knownCalendars: "knownCalendars",
    knownCalendarsUpdatedAt: "knownCalendarsUpdatedAt",
    lastError: "lastError",
    atTimeNotifications: "atTimeNotifications",
    timeTokenStyle: "timeTokenStyle",
  });

  const DEFAULTS = Object.freeze({
    preferredCalendarName: "",
    enabled: false,
  });

  // Earlier versions hard-coded "1 hour + 5 minutes" and stored nothing, so
  // there is nothing to migrate: a missing key simply means these defaults.
  const DEFAULT_AT_TIME_NOTIFICATIONS = Object.freeze([
    Object.freeze({ amount: 1, unit: "hours" }),
    Object.freeze({ amount: 10, unit: "minutes" }),
  ]);
  const AT_TIME_UNITS = Object.freeze(["minutes", "hours"]);
  const MAX_AT_TIME_AMOUNT = 40320; // 4 weeks in minutes

  // Keep valid { amount, unit } entries, drop duplicates (60 minutes = 1 hour).
  // Returns null when the value is not a list; [] is a valid "add nothing".
  function normalizeAtTimeNotifications(list) {
    if (!Array.isArray(list)) return null;
    const out = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const amount = Number(item.amount);
      const unit = typeof item.unit === "string" ? item.unit.trim().toLowerCase().replace(/s?$/, "s") : "";
      if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AT_TIME_AMOUNT) continue;
      if (!AT_TIME_UNITS.includes(unit)) continue;
      const minutes = unit === "hours" ? amount * 60 : amount;
      if (out.some((o) => (o.unit === "hours" ? o.amount * 60 : o.amount) === minutes)) continue;
      out.push({ amount, unit });
    }
    return out;
  }

  async function getAtTimeNotifications(area = defaultArea()) {
    const raw = area ? await area.get([KEYS.atTimeNotifications]) : {};
    const list = normalizeAtTimeNotifications(raw[KEYS.atTimeNotifications]);
    return list || DEFAULT_AT_TIME_NOTIFICATIONS.map((t) => ({ ...t }));
  }

  async function saveAtTimeNotifications(list, area = defaultArea()) {
    const next = normalizeAtTimeNotifications(list);
    if (!next || !area) return false;
    await area.set({ [KEYS.atTimeNotifications]: next });
    return true;
  }

  // "time" (plain time like "2pm", the default) or "atTime" ("@2pm").
  const TIME_TOKEN_STYLES = Object.freeze(["time", "atTime"]);

  function normalizeTimeTokenStyle(value) {
    return TIME_TOKEN_STYLES.includes(value) ? value : "time";
  }

  async function getTimeTokenStyle(area = defaultArea()) {
    const raw = area ? await area.get([KEYS.timeTokenStyle]) : {};
    return normalizeTimeTokenStyle(raw[KEYS.timeTokenStyle]);
  }

  async function saveTimeTokenStyle(style, area = defaultArea()) {
    if (!TIME_TOKEN_STYLES.includes(style) || !area) return false;
    await area.set({ [KEYS.timeTokenStyle]: style });
    return true;
  }

  function defaultArea() {
    return root.chrome && root.chrome.storage && root.chrome.storage.local;
  }

  function normalizeSettings(raw) {
    const src = raw || {};
    return {
      preferredCalendarName:
        typeof src.preferredCalendarName === "string" ? src.preferredCalendarName : DEFAULTS.preferredCalendarName,
      enabled: src.enabled === true,
    };
  }

  async function getSettings(area = defaultArea()) {
    if (!area) return normalizeSettings();
    const raw = await area.get({ ...DEFAULTS });
    return normalizeSettings(raw);
  }

  async function saveSettings(partial, area = defaultArea()) {
    const update = {};
    if (partial && typeof partial.preferredCalendarName === "string") {
      update.preferredCalendarName = partial.preferredCalendarName;
    }
    if (partial && typeof partial.enabled === "boolean") update.enabled = partial.enabled;
    if (area && Object.keys(update).length) await area.set(update);
    return update;
  }

  function onSettingsChanged(callback, events, area) {
    const onChanged = events || (root.chrome && root.chrome.storage && root.chrome.storage.onChanged);
    if (!onChanged) return () => {};
    const listener = (changes, areaName) => {
      if (areaName !== "local") return;
      if (!(KEYS.preferredCalendarName in changes) && !(KEYS.enabled in changes)) return;
      getSettings(area || defaultArea()).then(callback);
    };
    onChanged.addListener(listener);
    return () => onChanged.removeListener(listener);
  }

  const cleanNames = (list) => {
    const out = [];
    for (const n of Array.isArray(list) ? list : []) {
      if (typeof n !== "string") continue;
      const v = n.replace(/\s+/g, " ").trim();
      if (v && !out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v);
    }
    return out;
  };

  // { seen: boolean, names: string[], updatedAt: number | null }
  async function getKnownCalendars(area = defaultArea()) {
    const raw = area ? await area.get([KEYS.knownCalendars, KEYS.knownCalendarsUpdatedAt]) : {};
    const updatedAt = typeof raw[KEYS.knownCalendarsUpdatedAt] === "number" ? raw[KEYS.knownCalendarsUpdatedAt] : null;
    return { seen: updatedAt !== null, names: cleanNames(raw[KEYS.knownCalendars]), updatedAt };
  }

  // Save the sidebar names; skips the write when nothing changed.
  async function saveKnownCalendars(names, area = defaultArea(), now = Date.now()) {
    const next = cleanNames(names);
    if (!next.length) return false; // nothing visible: keep the last known list
    const current = await getKnownCalendars(area);
    if (current.seen && JSON.stringify(current.names) === JSON.stringify(next)) return false;
    if (area) await area.set({ [KEYS.knownCalendars]: next, [KEYS.knownCalendarsUpdatedAt]: now });
    return true;
  }

  async function getLastError(area = defaultArea()) {
    const raw = area ? await area.get([KEYS.lastError]) : {};
    return raw[KEYS.lastError] || null;
  }

  async function setLastError(error, area = defaultArea(), now = Date.now()) {
    if (!area) return;
    await area.set({ [KEYS.lastError]: error ? { ...error, at: now } : null });
  }

  // Listen to any local storage change; callback gets the changed keys.
  function onStorageChanged(callback, events) {
    const onChanged = events || (root.chrome && root.chrome.storage && root.chrome.storage.onChanged);
    if (!onChanged) return () => {};
    const listener = (changes, areaName) => {
      if (areaName === "local") callback(Object.keys(changes));
    };
    onChanged.addListener(listener);
    return () => onChanged.removeListener(listener);
  }

  const api = {
    DEFAULT_AT_TIME_NOTIFICATIONS,
    AT_TIME_UNITS,
    MAX_AT_TIME_AMOUNT,
    normalizeAtTimeNotifications,
    getAtTimeNotifications,
    saveAtTimeNotifications,
    TIME_TOKEN_STYLES,
    normalizeTimeTokenStyle,
    getTimeTokenStyle,
    saveTimeTokenStyle,
    KEYS, DEFAULTS, normalizeSettings, getSettings, saveSettings, onSettingsChanged, onStorageChanged, getKnownCalendars, saveKnownCalendars, getLastError, setLastError };
  GCD.settings = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
