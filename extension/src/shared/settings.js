// Settings shared by the popup and the content script.
// Stored in chrome.storage.local:
//   preferredCalendarName: string  (calendar to pre-select for new events)
//   enabled: boolean               (master on/off switch for the extension)
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  const KEYS = Object.freeze({
    preferredCalendarName: "preferredCalendarName",
    enabled: "enabled",
  });

  const DEFAULTS = Object.freeze({
    preferredCalendarName: "",
    enabled: false,
  });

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

  const api = { KEYS, DEFAULTS, normalizeSettings, getSettings, saveSettings, onSettingsChanged };
  GCD.settings = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
