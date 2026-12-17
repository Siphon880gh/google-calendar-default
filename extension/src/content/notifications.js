// "@time" notifications: make an event's popup notifications exactly the
// configured set (default "1 hour before" and "10 minutes before"):
//   - configured ones that are already there are kept (60 minutes == 1 hour),
//   - missing ones are added with Google Calendar's "Add notification",
//   - other popup notifications (and duplicates) are removed,
//   - email notifications and rows we can't read are left alone.
// All-day events have no minutes/hours: rows read "N days before at <time>", so
// each offset is turned into a clock time relative to the leading time
// (11am with 1 hour before -> "0 days before at 10:00am"; an offset that
// crosses midnight becomes "1 day before at ...").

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

  // "9:00am" / "10:50 PM" / "12am" -> minutes after midnight, or null.
  function parseClock(value) {
    const m = typeof value === "string" ? value.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i) : null;
    if (!m) return null;
    const hour = parseInt(m[1], 10);
    const minute = m[2] ? parseInt(m[2], 10) : 0;
    if (hour < 1 || hour > 12 || minute > 59) return null;
    return (hour % 12 + (m[3].toLowerCase() === "p" ? 12 : 0)) * 60 + minute;
  }

  // 600 -> "10:00am", 1380 -> "11:00pm", 0 -> "12:00am".
  function formatClock(minutes) {
    const h24 = Math.floor(minutes / 60) % 24;
    const m = minutes % 60;
    return `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(m).padStart(2, "0")}${h24 < 12 ? "am" : "pm"}`;
  }

  // All-day target for a timed offset. The notification fires at
  // (token time - offset) on the event's day (day 0) or the days before it.
  //   { minutes: offset - tokenMinutes (key: minutes before the day's midnight),
  //     days, time (minutes after midnight), allDay: true }
  function toAllDayTargets(configured, tokenMinutes) {
    if (!Number.isFinite(tokenMinutes)) return [];
    return toTargets(configured).map((t) => {
      const fire = tokenMinutes - t.minutes; // minutes after the day's midnight
      const days = fire >= 0 ? 0 : Math.ceil(-fire / 1440);
      return { minutes: -fire, days, time: fire + days * 1440, allDay: true, offset: t.minutes };
    });
  }

  // row: { method, amount, unit, time, label, text } as read by
  // selectors.readNotificationRow. Timed rows: minutes before the start, from
  // the inputs, else the aria-label ("1 hour before"), else the text.
  // All-day rows ("N days before at 9:00am"): minutes before the day's midnight
  // (days * 1440 - clock time), from the inputs only: their labels can lag.
  function rowInfo(row) {
    const allDay = row.time != null || /\bat\s+\d/i.test(row.label || "");
    let minutes = null;
    if (allDay) {
      const clock = parseClock(row.time);
      const span = row.amount != null && row.unit ? toMinutes(row.amount, row.unit) : null;
      if (span != null && clock != null) minutes = span - clock;
    } else {
      minutes = row.amount != null && row.unit ? toMinutes(row.amount, row.unit) : null;
      if (minutes == null) minutes = parseNotificationText(row.label);
      if (minutes == null) minutes = parseNotificationText(row.text);
    }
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

  // Types a clock time into an all-day row's "Time of day" field. Picks the
  // matching half-hour option when the list offers one, otherwise types it and
  // commits with Enter + blur. Returns whether the field now shows the time.
  async function setTimeOfDay(input, minutes) {
    const { selectors, actions } = GCD;
    if (!input) return false;
    const wanted = formatClock(minutes);
    const shows = () => parseClock(input.value) === minutes;
    if (shows()) return true;
    actions.userClick(input);
    if (typeof input.focus === "function") input.focus();
    const listId = input.getAttribute("aria-controls");
    const list = listId ? input.ownerDocument.getElementById(listId) : null;
    const option =
      list &&
      (await actions.waitFor(
        () =>
          [...list.querySelectorAll('[role="option"]')].find(
            (o) => parseClock(selectors.getOptionText(o)) === minutes && selectors.isVisible(o)
          ),
        { timeout: 400 }
      ));
    if (option) {
      actions.userClick(option);
      await actions.waitFor(shows, { timeout: 500 });
    }
    if (!shows()) {
      actions.setInputValue(input, wanted);
      for (const type of ["keydown", "keyup"]) {
        input.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      }
      if (typeof input.blur === "function") input.blur();
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      await actions.waitFor(shows, { timeout: 500 });
    }
    return shows();
  }

  // Fills a freshly added row: timed rows get amount + unit, all-day rows get
  // days + "before at" time.
  async function fillRow(row, target) {
    const { selectors, actions } = GCD;
    const controls = selectors.getNotificationRowControls(row);
    const lower = (v) => String(v || "").trim().toLowerCase();
    await choosePickerOption(controls.method, "Notification", lower);
    if (target.allDay) {
      if (controls.amount) actions.setInputValue(controls.amount, target.days);
      await choosePickerOption(controls.unit, "days", (v) => singularUnit(v) || lower(v));
      await setTimeOfDay(controls.time, target.time);
    } else {
      if (controls.amount) actions.setInputValue(controls.amount, target.amount);
      await choosePickerOption(controls.unit, target.unit, (v) => singularUnit(v) || lower(v));
    }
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
      GCD.log.warn(`${LOG_PREFIX} Could not find "Add notification".`);
      return false;
    }
    const before = selectors.getNotificationRows(editor).length;
    actions.userClick(button);
    const row = await actions.waitFor(
      () => {
        const now = selectors.getNotificationRows(editor);
        return now.length > before ? now[now.length - 1] : null;
      },
      { timeout: 2000 }
    );
    if (!row) {
      GCD.log.warn(`${LOG_PREFIX} "Add notification" did not add a row.`);
      return false;
    }
    if (await fillRow(row, target)) return true;
    // Don't leave a wrongly filled row (e.g. Google's default 9:00am) behind.
    await removeRow(editor, row);
    GCD.log.warn(`${LOG_PREFIX} Could not set a notification (${target.allDay ? "all-day " : ""}${target.minutes}).`);
    return false;
  }

  // Makes the event's popup notifications match the configured list
  // (`configured` is the stored [{ amount, unit }]; null/undefined = defaults).
  // Repeats until a pass changes nothing, in case rows were still loading.
  // Options:
  //   existing:      the event is an existing one (its rows may load late)
  //   tokenMinutes:  minutes after midnight named by the @time token; needed
  //                  for all-day events, whose rows are "N days before at <time>"
  //   shouldStop():  return true to abandon the sync (e.g. the form lock timed out)
  // Returns { added: [key], removed: [key], allDay }; key = minutes before the
  // start (timed) or before the day's midnight (all-day).
  async function ensureAtTimeNotifications(editor, configured, { existing = false, tokenMinutes = null, shouldStop = () => false } = {}) {
    const { selectors } = GCD;
    const result = { added: [], removed: [], allDay: false };
    if (!editor) return result;
    for (let pass = 0; pass < MAX_PASSES && !shouldStop(); pass++) {
      await waitForRowsSettled(editor, existing);
      if (shouldStop()) break;
      const allDay = selectors.isAllDayEditor(editor);
      result.allDay = allDay;
      if (allDay && !Number.isFinite(tokenMinutes)) {
        GCD.log.warn(`${LOG_PREFIX} All-day event: no @time token to compute notification times from.`);
        break;
      }
      const targets = allDay ? toAllDayTargets(configured, tokenMinutes) : toTargets(configured);
      const rows = selectors.getNotificationRows(editor);
      const plan = planSync(rows.map(selectors.readNotificationRow), targets);
      if (!plan.remove.length && !plan.missing.length) break;
      let failed = false;
      // Remove from the bottom up so earlier rows keep their positions.
      for (const index of [...plan.remove].reverse()) {
        if (shouldStop()) return result;
        const row = rows[index];
        const key = rowInfo(selectors.readNotificationRow(row)).minutes;
        if (await removeRow(editor, row)) result.removed.push(key);
        else {
          failed = true;
          GCD.log.warn(`${LOG_PREFIX} Could not remove a notification.`);
        }
      }
      for (const target of plan.missing) {
        if (shouldStop()) return result;
        if (await addTarget(editor, target)) result.added.push(target.minutes);
        else failed = true;
      }
      if (failed) break;
    }
    return result;
  }

  const api = { TARGETS, toTargets, singularUnit, toMinutes, parseNotificationText, rowInfo, planSync, missingTargets, parseClock, formatClock, toAllDayTargets, ensureAtTimeNotifications };
  GCD.notifications = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
