// "@time" notifications: make an event's popup notifications exactly the
// configured set (default "1 hour before" and "10 minutes before"):
//   - configured ones that are already there are kept (60 minutes == 1 hour),
//   - missing ones are added with Google Calendar's "Add notification",
//   - other popup notifications (and duplicates) are removed,
//   - email notifications and rows we can't read are left alone.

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
    const method = row.method || (/\bemail\b/i.test(`${row.label || ""} ${row.text || ""}`) ? "email" : "notification");
    return { method, minutes };
  }

  // What to do with the event's current rows so they match `targets`:
  //   { remove: [row indexes], missing: [targets] }
  // Pure: rows are { method, amount, unit, label, text } as read by
  // selectors.readNotificationRow. Email rows and rows whose time can't be read
  // are never removed; a second row for the same time is a duplicate.
  function planSync(rows, targets = TARGETS) {
    const wanted = new Set(targets.map((t) => t.minutes));
    const seen = new Set();
    const remove = [];
    (rows || []).forEach((row, index) => {
      const info = rowInfo(row);
      if (info.method !== "notification" || info.minutes == null) return;
      if (wanted.has(info.minutes) && !seen.has(info.minutes)) seen.add(info.minutes);
      else remove.push(index);
    });
    return { remove, missing: targets.filter((t) => !seen.has(t.minutes)) };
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

  const SETTLE_QUIET_MS = 400;
  const SETTLE_QUIET_EMPTY_MS = 1200;
  const SETTLE_TIMEOUT_MS = 3000;
  const MAX_PASSES = 3;

  const signature = (editor) =>
    GCD.selectors
      .getNotificationRows(editor)
      .map((row) => {
        const r = GCD.selectors.readNotificationRow(row);
        return `${r.method}|${r.amount}|${r.unit}|${r.label}`;
      })
      .join(";");

  // Existing events fill in their notification rows after the title appears.
  // Wait until the "Add notification" button is there and the rows have stopped
  // changing, so we never act on a half-loaded list.
  // An existing event that shows no rows yet may still be loading them, so it
  // gets a longer quiet period before we believe the list is really empty.
  async function waitForRowsSettled(editor, existing, timeoutMs = SETTLE_TIMEOUT_MS) {
    const { selectors } = GCD;
    const start = Date.now();
    let last = null;
    let since = Date.now();
    while (Date.now() - start < timeoutMs) {
      const sig = selectors.findAddNotificationButton(editor) ? signature(editor) : null;
      if (sig !== last) {
        last = sig;
        since = Date.now();
      } else if (sig !== null) {
        const empty = !selectors.getNotificationRows(editor).length;
        const quietMs = existing && empty ? SETTLE_QUIET_EMPTY_MS : SETTLE_QUIET_MS;
        if (Date.now() - since >= quietMs) return true;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  }

  async function removeRow(editor, row) {
    const { selectors, actions } = GCD;
    const button = selectors.getNotificationRemoveButton(row);
    if (!button) return false;
    const before = selectors.getNotificationRows(editor).length;
    actions.userClick(button);
    const gone = await actions.waitFor(() => !row.isConnected || selectors.getNotificationRows(editor).length < before);
    return !!gone;
  }

  async function addTarget(editor, target) {
    const { selectors, actions } = GCD;
    const button = selectors.findAddNotificationButton(editor);
    if (!button) {
      console.warn(`${LOG_PREFIX} Could not find "Add notification".`);
      return false;
    }
    const before = selectors.getNotificationRows(editor).length;
    actions.userClick(button);
    const row = await actions.waitFor(() => {
      const now = selectors.getNotificationRows(editor);
      return now.length > before ? now[now.length - 1] : null;
    });
    if (!row) {
      console.warn(`${LOG_PREFIX} "Add notification" did not add a row.`);
      return false;
    }
    if (await fillRow(row, target)) return true;
    console.warn(`${LOG_PREFIX} Could not set a notification ${target.minutes} minutes before.`);
    return false;
  }

  // Makes the event's popup notifications match the configured list
  // (`configured` is the stored [{ amount, unit }]; null/undefined = defaults).
  // Repeats until a pass changes nothing, in case rows were still loading.
  // `existing`: the event is an existing one (its rows may load late).
  // Returns { added: [minutes], removed: [minutes] }.
  async function ensureAtTimeNotifications(editor, configured, { existing = false } = {}) {
    const { selectors } = GCD;
    const result = { added: [], removed: [] };
    if (!editor) return result;
    const targets = toTargets(configured);
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      await waitForRowsSettled(editor, existing);
      const rows = selectors.getNotificationRows(editor);
      const plan = planSync(rows.map(selectors.readNotificationRow), targets);
      if (!plan.remove.length && !plan.missing.length) break;
      let failed = false;
      // Remove from the bottom up so earlier rows keep their positions.
      for (const index of [...plan.remove].reverse()) {
        const row = rows[index];
        const minutes = rowInfo(selectors.readNotificationRow(row)).minutes;
        if (await removeRow(editor, row)) result.removed.push(minutes);
        else {
          failed = true;
          console.warn(`${LOG_PREFIX} Could not remove a ${minutes}-minute notification.`);
        }
      }
      for (const target of plan.missing) {
        if (await addTarget(editor, target)) result.added.push(target.minutes);
        else failed = true;
      }
      if (failed) break;
    }
    return result;
  }

  const api = { TARGETS, toTargets, singularUnit, toMinutes, parseNotificationText, rowInfo, planSync, missingTargets, ensureAtTimeNotifications };
  GCD.notifications = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
