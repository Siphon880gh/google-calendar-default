// "@time" notifications: make sure an event has the configured notifications
// (default "1 hour before" and "10 minutes before"), using Google Calendar's
// "Add notification".
(function (root) {
  const GCD = (root.GCD = root.GCD || {});
  const LOG_PREFIX = "[Google Calendar Default]";

  const UNIT_MINUTES = { minute: 1, hour: 60, day: 1440, week: 10080 };

  // Default targets, used when the caller passes no configured list.
  const TARGETS = Object.freeze([
    Object.freeze({ minutes: 60, amount: 1, unit: "hours" }),
    Object.freeze({ minutes: 10, amount: 10, unit: "minutes" }),
  ]);

  // Configured list ([{ amount, unit }], as stored by settings) -> targets with
  // minutes. Invalid entries and duplicates are dropped; null/undefined or a
  // non-list means the defaults. An empty list means no notifications.
  function toTargets(list) {
    if (!Array.isArray(list)) return [...TARGETS];
    const out = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const amount = Number(item.amount);
      const unit = singularUnit(item.unit);
      if (!Number.isInteger(amount) || amount < 1 || (unit !== "minute" && unit !== "hour")) continue;
      const minutes = toMinutes(amount, unit);
      if (out.some((t) => t.minutes === minutes)) continue;
      out.push({ minutes, amount, unit: unit + "s" });
    }
    return out;
  }

  function singularUnit(unit) {
    if (typeof unit !== "string") return null;
    const u = unit.trim().toLowerCase().replace(/s$/, "");
    return u in UNIT_MINUTES ? u : null;
  }

  function toMinutes(amount, unit) {
    const u = singularUnit(unit);
    if (!u || typeof amount !== "number" || !Number.isFinite(amount)) return null;
    return amount * UNIT_MINUTES[u];
  }

  // Parse text like "1 hour before" or "60 minutes before" into minutes.
  function parseNotificationText(value) {
    if (typeof value !== "string") return null;
    const m = value.match(/(\d+)\s*(minutes?|hours?|days?|weeks?)\b/i);
    return m ? toMinutes(parseInt(m[1], 10), m[2]) : null;
  }

  // row: { method, amount, unit, label, text } as read by selectors.readNotificationRow.
  // Minutes come from the inputs, else the row's aria-label ("1 hour before"),
  // else its text.
  function rowInfo(row) {
    let minutes = row.amount != null && row.unit ? toMinutes(row.amount, row.unit) : null;
    if (minutes == null) minutes = parseNotificationText(row.label);
    if (minutes == null) minutes = parseNotificationText(row.text);
    const method = row.method || (/\bemail\b/i.test(row.text || "") ? "email" : "notification");
    return { method, minutes };
  }

  // Which of `targets` (default TARGETS) are not yet present as "Notification"
  // (not email) rows.
  function missingTargets(rows, targets = TARGETS) {
    const have = new Set(
      (rows || [])
        .map(rowInfo)
        .filter((r) => r.method === "notification" && r.minutes != null)
        .map((r) => r.minutes)
    );
    return targets.filter((t) => !have.has(t.minutes));
  }

  async function choosePickerOption(picker, wanted, normalize) {
    const { selectors, actions } = GCD;
    if (!picker) return false;
    if (normalize(selectors.getPickerValueText(picker)) === normalize(wanted)) return true;
    if (!selectors.isPickerOpen(picker)) actions.userClick(picker);
    const option = await actions.waitFor(() =>
      selectors.getPickerOptions(picker).find((o) => normalize(selectors.getOptionText(o)) === normalize(wanted))
    );
    if (!option) {
      if (selectors.isPickerOpen(picker)) actions.userClick(picker);
      return false;
    }
    actions.userClick(option);
    return true;
  }

  async function fillRow(row, target) {
    const { selectors, actions } = GCD;
    const controls = selectors.getNotificationRowControls(row);
    const lower = (v) => String(v || "").trim().toLowerCase();
    await choosePickerOption(controls.method, "Notification", lower);
    if (controls.amount) actions.setInputValue(controls.amount, target.amount);
    await choosePickerOption(controls.unit, target.unit, (v) => singularUnit(v) || lower(v));
    const info = rowInfo(selectors.readNotificationRow(row));
    return info.method === "notification" && info.minutes === target.minutes;
  }

  // Adds whichever of the configured (or default) target notifications are
  // missing. `configured` is the stored [{ amount, unit }] list. Returns the
  // list of minutes added. Never removes or edits existing notifications.
  async function ensureAtTimeNotifications(editor, configured) {
    const { selectors, actions } = GCD;
    const added = [];
    if (!editor) return added;
    const rows = selectors.getNotificationRows(editor).map(selectors.readNotificationRow);
    for (const target of missingTargets(rows, toTargets(configured))) {
      const button = selectors.findAddNotificationButton(editor);
      if (!button) {
        console.warn(`${LOG_PREFIX} Could not find "Add notification".`);
        break;
      }
      const before = selectors.getNotificationRows(editor).length;
      actions.userClick(button);
      const row = await actions.waitFor(() => {
        const now = selectors.getNotificationRows(editor);
        return now.length > before ? now[now.length - 1] : null;
      });
      if (!row) {
        console.warn(`${LOG_PREFIX} "Add notification" did not add a row.`);
        break;
      }
      if (await fillRow(row, target)) added.push(target.minutes);
      else console.warn(`${LOG_PREFIX} Could not set a notification ${target.minutes} minutes before.`);
    }
    return added;
  }

  const api = { TARGETS, toTargets, singularUnit, toMinutes, parseNotificationText, rowInfo, missingTargets, ensureAtTimeNotifications };
  GCD.notifications = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
