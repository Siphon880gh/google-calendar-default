// Popup: preferred calendar name + on/off switch, saved automatically; warns
// when the typed name isn't one of the calendars seen in Calendar's sidebar;
// toggles an inline troubleshooting panel.
(function () {
  const S = globalThis.GCD.settings;
  const { normalizeName } = globalThis.GCD.matcher;
  const nameInput = document.getElementById("calendar-name");
  const enabledSwitch = document.getElementById("enabled");
  const status = document.getElementById("calendar-status");
  const helpToggle = document.getElementById("help-toggle");
  const helpPanel = document.getElementById("help-panel");

  const NOT_SEEN_NOTE = "Open Google Calendar once so the extension can see your calendars.";

  let known = { seen: false, names: [] };
  let lastError = null;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  // "warning" | "note" | null
  function calendarWarning(preferredName, knownCalendars) {
    const wanted = normalizeName(preferredName);
    if (!wanted) return null;
    if (!knownCalendars.seen) return { kind: "note", text: NOT_SEEN_NOTE };
    const found = knownCalendars.names.some((n) => normalizeName(n) === wanted);
    if (found) return null;
    return {
      kind: "warning",
      text: `No calendar named "${preferredName.trim()}" found.`,
      calendars: knownCalendars.names,
    };
  }

  function renderStatus() {
    const result = calendarWarning(nameInput.value, known);
    status.replaceChildren();
    status.className = "status";
    if (result) {
      status.classList.add(result.kind === "warning" ? "status-warning" : "status-note");
      status.append(el("p", result.text, "status-text"));
      if (result.calendars && result.calendars.length) {
        status.append(el("p", "Calendars found:", "status-sub"));
        const list = el("ul", null, "status-list");
        for (const name of result.calendars) list.append(el("li", name));
        status.append(list);
      }
      status.hidden = false;
      return;
    }
    // No sidebar mismatch: show a recent failure from the page, if any.
    if (lastError && lastError.type === "no-such-calendar" && normalizeName(lastError.name) === normalizeName(nameInput.value) && normalizeName(nameInput.value)) {
      status.classList.add("status-warning");
      status.append(el("p", `Last time, no calendar named "${lastError.name}" was found in the event's calendar list.`, "status-text"));
      status.hidden = false;
      return;
    }
    status.hidden = true;
  }

  async function loadState() {
    const [settings, knownCalendars, error, atTimeListSaved, style] = await Promise.all([
      S.getSettings(),
      S.getKnownCalendars(),
      S.getLastError(),
      S.getAtTimeNotifications(),
      S.getTimeTokenStyle(),
    ]);
    atTime = atTimeListSaved;
    renderAtTime();
    showStyle(style);
    nameInput.value = settings.preferredCalendarName;
    enabledSwitch.checked = settings.enabled;
    known = knownCalendars;
    lastError = error;
    renderStatus();
  }

  nameInput.addEventListener("input", () => {
    S.saveSettings({ preferredCalendarName: nameInput.value });
    renderStatus();
  });

  enabledSwitch.addEventListener("change", () => {
    S.saveSettings({ enabled: enabledSwitch.checked });
  });

  // ---- @time notifications list ------------------------------------------
  const atTimeList = document.getElementById("at-time-list");
  const atTimeAdd = document.getElementById("at-time-add");
  const atTimeEmpty = document.getElementById("at-time-empty");
  let atTime = [];

  function describe(item) {
    const unit = item.amount === 1 ? item.unit.replace(/s$/, "") : item.unit;
    return `${item.amount} ${unit} before`;
  }

  // Store the list; if normalising dropped an invalid or duplicate entry,
  // redraw so the popup shows what is actually stored.
  async function saveAtTime() {
    atTimeEmpty.hidden = atTime.length > 0;
    await S.saveAtTimeNotifications(atTime);
    const stored = await S.getAtTimeNotifications();
    if (JSON.stringify(stored) !== JSON.stringify(atTime)) {
      atTime = stored;
      renderAtTime();
    }
  }

  function renderAtTime() {
    atTimeList.replaceChildren();
    atTime.forEach((item, index) => {
      const li = el("li", null, "at-time-row");
      const amount = el("input");
      amount.type = "number";
      amount.min = "1";
      amount.max = String(S.MAX_AT_TIME_AMOUNT);
      amount.step = "1";
      amount.value = String(item.amount);
      amount.setAttribute("aria-label", "Amount");
      amount.addEventListener("change", () => {
        const value = Number(amount.value);
        if (!Number.isInteger(value) || value < 1 || value > S.MAX_AT_TIME_AMOUNT) {
          amount.value = String(atTime[index].amount);
          return;
        }
        atTime[index] = { ...atTime[index], amount: value };
        saveAtTime();
        remove.setAttribute("aria-label", `Remove ${describe(atTime[index])}`);
      });

      const unit = el("select");
      unit.setAttribute("aria-label", "Unit");
      for (const u of S.AT_TIME_UNITS) {
        const option = el("option", u);
        option.value = u;
        unit.append(option);
      }
      unit.value = item.unit;
      unit.addEventListener("change", () => {
        atTime[index] = { ...atTime[index], unit: unit.value };
        saveAtTime();
        remove.setAttribute("aria-label", `Remove ${describe(atTime[index])}`);
      });

      const remove = el("button", "✕", "icon-btn");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${describe(item)}`);
      remove.addEventListener("click", () => {
        atTime.splice(index, 1);
        saveAtTime();
        renderAtTime();
        atTimeAdd.focus();
      });

      li.append(amount, unit, el("span", "before", "at-time-before"), remove);
      atTimeList.append(li);
    });
    atTimeEmpty.hidden = atTime.length > 0;
  }

  atTimeAdd.addEventListener("click", () => {
    // Suggest a value that isn't already in the list.
    const used = new Set(atTime.map((t) => (t.unit === "hours" ? t.amount * 60 : t.amount)));
    const suggestion = [10, 15, 30, 5, 60, 120].find((m) => !used.has(m)) || 20;
    atTime.push(suggestion % 60 === 0 ? { amount: suggestion / 60, unit: "hours" } : { amount: suggestion, unit: "minutes" });
    saveAtTime();
    renderAtTime();
    const inputs = atTimeList.querySelectorAll('input[type="number"]');
    const last = inputs[inputs.length - 1];
    if (last) {
      last.focus();
      last.select();
    }
  });

  // ---- Title time style (TIME / @TIME) ------------------------------------
  const styleRadios = [...document.querySelectorAll('input[name="time-token-style"]')];
  const tokenHint = document.getElementById("token-hint");

  function showStyle(style) {
    for (const radio of styleRadios) radio.checked = radio.value === style;
    tokenHint.replaceChildren(
      style === "atTime" ? "Titles with an @time (like " : "Titles that start with a time (like ",
      (() => {
        const code = document.createElement("code");
        code.textContent = style === "atTime" ? "Lunch @2pm" : "2pm Lunch";
        return code;
      })(),
      ") get the notifications above on the event details page."
    );
  }

  for (const radio of styleRadios) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      S.saveTimeTokenStyle(radio.value);
      showStyle(radio.value);
    });
  }

  helpToggle.addEventListener("click", () => {
    const open = helpPanel.hidden;
    helpPanel.hidden = !open;
    helpToggle.setAttribute("aria-expanded", String(open));
  });

  S.onStorageChanged(async (keys) => {
    if (keys.includes(S.KEYS.knownCalendars) || keys.includes(S.KEYS.knownCalendarsUpdatedAt)) {
      known = await S.getKnownCalendars();
    }
    if (keys.includes(S.KEYS.lastError)) lastError = await S.getLastError();
    if (keys.includes(S.KEYS.timeTokenStyle)) showStyle(await S.getTimeTokenStyle());
    if (keys.includes(S.KEYS.atTimeNotifications) && !atTimeList.contains(document.activeElement)) {
      atTime = await S.getAtTimeNotifications();
      renderAtTime();
    }
    if (keys.includes(S.KEYS.preferredCalendarName)) {
      const settings = await S.getSettings();
      if (document.activeElement !== nameInput) nameInput.value = settings.preferredCalendarName;
    }
    renderStatus();
  });

  loadState();
})();
