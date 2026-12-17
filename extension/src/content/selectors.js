// The ONLY module with DOM selectors for Google Calendar.
// Google's class names are obfuscated and change often, so everything here is
// based on ARIA roles, aria-labels / aria-labelledby and visible text.
// If the real UI changes, fix it here (and mirror it in tests/fixtures).
(function (root) {
  const GCD = (root.GCD = root.GCD || {});

  const text = (el) => (el && el.textContent ? el.textContent.replace(/\s+/g, " ").trim() : "");

  function isVisible(el) {
    return !!(el && el.isConnected && el.getClientRects().length > 0);
  }

  // Accessible name: aria-label, then aria-labelledby, then visible text.
  function accessibleName(el) {
    if (!el) return "";
    const label = el.getAttribute("aria-label");
    if (label) return label.trim();
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const doc = el.ownerDocument;
      const joined = labelledBy
        .split(/\s+/)
        .map((id) => text(doc.getElementById(id)))
        .filter(Boolean)
        .join(" ");
      if (joined) return joined;
    }
    return text(el);
  }

  // ---- Calendar picker -------------------------------------------------------

  const PICKER_CANDIDATES = '[role="combobox"], [aria-haspopup="listbox"]';
  const CALENDAR_NAME = /\bcalendar\b/i;

  // The "Calendar" combobox, visible or not. Real quick-create (verified
  // 2026-12-09) keeps it in a hidden section until the calendar row is
  // clicked, so hidden pickers count; visible ones and an exact "Calendar"
  // name are preferred.
  function findCalendarPicker(container) {
    if (!container) return null;
    const found = [...container.querySelectorAll(PICKER_CANDIDATES)].filter((el) =>
      CALENDAR_NAME.test(accessibleName(el))
    );
    const score = (el) => (isVisible(el) ? 2 : 0) + (/^calendar$/i.test(accessibleName(el)) ? 1 : 0);
    found.sort((a, b) => score(b) - score(a));
    return found[0] || null;
  }

  // Quick-create's collapsed calendar row:
  //   <button aria-expanded="false" aria-controls="..."><span data-key="calendar">NAME</span>...
  function findCalendarSummary(container) {
    if (!container) return null;
    const name = container.querySelector('[data-key="calendar"]');
    return name ? name.closest('button, [role="button"]') : null;
  }

  function getCalendarSummaryText(container) {
    return text(container && container.querySelector('[data-key="calendar"]'));
  }

  function isPickerOpen(picker) {
    return !!picker && picker.getAttribute("aria-expanded") === "true";
  }

  function listboxForPicker(picker) {
    if (!picker) return null;
    const doc = picker.ownerDocument;
    const id = picker.getAttribute("aria-controls") || picker.getAttribute("aria-owns");
    if (id) {
      const byId = doc.getElementById(id);
      if (byId) return byId;
    }
    const inside = picker.querySelector('[role="listbox"]');
    if (inside) return inside;
    const visible = [...doc.querySelectorAll('[role="listbox"]')].filter(isVisible);
    return visible.length ? visible[visible.length - 1] : null;
  }

  function getPickerOptions(picker) {
    const listbox = listboxForPicker(picker);
    return listbox ? [...listbox.querySelectorAll('[role="option"]')] : [];
  }

  function getOptionText(option) {
    if (!option) return "";
    return (option.getAttribute("data-text") || option.getAttribute("aria-label") || text(option)).trim();
  }

  // Selected value shown in a combobox: its visible text, else its value.
  function getPickerValueText(picker) {
    if (!picker) return "";
    return text(picker) || (picker.value || "").trim();
  }

  // ---- Event editors -------------------------------------------------------

  const TITLE_INPUT = 'input[aria-label], textarea[aria-label], input[placeholder], textarea[placeholder]';
  const TITLE_NAME = /^(add title|title|add title and time)$/i;

  function findTitleInput(container) {
    if (!container) return null;
    for (const el of container.querySelectorAll(TITLE_INPUT)) {
      const name = el.getAttribute("aria-label") || el.getAttribute("placeholder") || "";
      if (TITLE_NAME.test(name.trim()) && isVisible(el)) return el;
    }
    return null;
  }

  // Quick-create popup: a visible dialog with an event title field and a
  // calendar picker (possibly hidden) or the collapsed calendar row.
  function findQuickCreateDialog(doc) {
    for (const dialog of doc.querySelectorAll('[role="dialog"]')) {
      if (!isVisible(dialog) || !findTitleInput(dialog)) continue;
      if (findCalendarPicker(dialog) || findCalendarSummary(dialog)) return dialog;
    }
    return null;
  }

  function isEventEditRoute(location) {
    return /\/eventedit(\/|$)/.test(location.pathname);
  }

  // Full event details page: the event-edit route's visible main region (or body).
  // Prefer a container with a visible calendar picker or summary row so a hidden
  // stale combobox elsewhere in the document never hijacks the editor.
  function findFullEventEditor(doc, location) {
    if (!isEventEditRoute(location)) return null;
    const mains = [...doc.querySelectorAll('[role="main"]')].filter(isVisible);
    const candidates = [...mains, doc.body];
    for (const el of candidates) {
      if (!el || !findTitleInput(el)) continue;
      const picker = findCalendarPicker(el);
      const summary = findCalendarSummary(el);
      if ((picker && isVisible(picker)) || (summary && isVisible(summary))) return el;
    }
    for (const el of candidates) {
      if (el && findTitleInput(el) && (findCalendarPicker(el) || findCalendarSummary(el))) return el;
    }
    return null;
  }

  // Existing event: an event id after /eventedit/ or a visible Delete action.
  function isExistingEventEditor(editor, location) {
    if (/\/eventedit\/[^/?#]+/.test(location.pathname)) return true;
    if (!editor) return false;
    for (const el of editor.querySelectorAll('button, [role="button"]')) {
      if (/^delete( event)?$/i.test(accessibleName(el)) && isVisible(el)) return true;
    }
    return false;
  }

  // ---- Notifications (full event details page) ------------------------------

  const METHOD_VALUES = /^(notification|email)$/i;
  const UNIT_VALUES = /^(minutes?|hours?|days?|weeks?)$/i;

  function isDisabled(el) {
    return !!(el && (el.disabled === true || el.getAttribute("aria-disabled") === "true"));
  }

  function findAddNotificationButton(editor) {
    if (!editor) return null;
    for (const el of editor.querySelectorAll('button, [role="button"]')) {
      if (/^add (a )?notification$/i.test(accessibleName(el)) && isVisible(el) && !isDisabled(el)) return el;
    }
    return null;
  }

  // The list of notification rows. Real Calendar (verified 2026-12-09):
  //   <ul aria-label="Notifications"> <li aria-label="10 minutes before" data-time-value="10"> ...
  // (no role="list"), so plain ul/ol are accepted as well as role="list".
  // Prefer a visible list so a hidden notifications list elsewhere in the page
  // does not mask the active editor's rows.
  const LIST_CANDIDATES = '[role="list"], ul, ol';

  function findNotificationsList(editor) {
    if (!editor) return null;
    const lists = [...editor.querySelectorAll(LIST_CANDIDATES)].filter(
      (el) => el.getAttribute("role") !== "listbox" && /^notifications?$/i.test((el.getAttribute("aria-label") || "").trim())
    );
    const visible = lists.find(isVisible);
    if (visible) return visible;
    if (lists.length) return lists[0];
    const add = findAddNotificationButton(editor);
    let node = add && add.parentElement;
    for (let i = 0; node && i < 6; i++, node = node.parentElement) {
      const list = [...node.querySelectorAll('[role="list"][aria-label*="otification"], ul[aria-label*="otification"]')].find(isVisible);
      if (list) return list;
    }
    return null;
  }

  function getNotificationRows(editor) {
    const list = findNotificationsList(editor);
    if (!list) return [];
    return [...list.children].filter(
      (el) => el.tagName === "LI" || el.getAttribute("role") === "listitem"
    );
  }

  // The remove (x) button of one notification row.
  function getNotificationRemoveButton(row) {
    if (!row) return null;
    const buttons = [...row.querySelectorAll('button, [role="button"]')].filter(
      (b) => !b.matches(PICKER_CANDIDATES) && !b.closest(PICKER_CANDIDATES)
    );
    return (
      buttons.find((b) => /^(remove|delete)\b/i.test(accessibleName(b))) ||
      buttons.find((b) => /\b(remove|delete)\b/i.test(accessibleName(b))) ||
      null
    );
  }

  // All-day rows end with "before at [Time of day]": a text input that is
  // itself a role=combobox (verified live 2026-12-09).
  const TIME_OF_DAY = 'input[aria-label="Time of day"], input[placeholder="hh:mm"]';

  function getRowTimeInput(row) {
    return row ? row.querySelector(TIME_OF_DAY) : null;
  }

  function rowPickers(row) {
    return [...row.querySelectorAll(PICKER_CANDIDATES)].filter((p) => !p.matches(TIME_OF_DAY));
  }

  // Controls inside one notification row, identified by the values they show.
  function getNotificationRowControls(row) {
    if (!row) return { method: null, amount: null, unit: null, time: null };
    const pickers = rowPickers(row);
    const amount = [...row.querySelectorAll('input[type="number"], input[inputmode="numeric"], input[type="text"]')].find(
      (i) => !i.matches(TIME_OF_DAY)
    );
    return {
      method: pickers.find((p) => METHOD_VALUES.test(getPickerValueText(p))) || null,
      amount: amount || null,
      unit: pickers.find((p) => UNIT_VALUES.test(getPickerValueText(p))) || null,
      time: getRowTimeInput(row),
    };
  }

  // { method, amount, unit, label, text }. label is the row's aria-label,
  // which real Calendar keeps in sync (e.g. "1 hour before").
  function readNotificationRow(row) {
    const { method, amount, unit, time } = getNotificationRowControls(row);
    const value = amount ? parseInt(amount.value, 10) : NaN;
    return {
      time: time ? (time.value || "").trim() : null, // all-day rows: "9:00am"
      method: method ? getPickerValueText(method).toLowerCase() : null,
      amount: Number.isFinite(value) ? value : null,
      unit: unit ? getPickerValueText(unit).toLowerCase() : null,
      label: (row.getAttribute("aria-label") || "").trim(),
      text: text(row),
    };
  }

  // ---- All-day events --------------------------------------------------------

  function findAllDayCheckbox(editor) {
    if (!editor) return null;
    for (const el of editor.querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]')) {
      if (/^all[- ]day$/i.test(accessibleName(el))) return el;
    }
    return null;
  }

  // All-day events: the "All day" box is ticked, or a row has "before at [time]".
  function isAllDayEditor(editor) {
    if (!editor) return false;
    const box = findAllDayCheckbox(editor);
    if (box && (box.checked === true || box.getAttribute("aria-checked") === "true")) return true;
    return getNotificationRows(editor).some((row) => !!getRowTimeInput(row));
  }

  // ---- Left sidebar calendar lists ------------------------------------------
  // Best guess, UNVERIFIED until the live-DOM pass: the sidebar has sections
  // headed "My calendars" and "Other calendars", each followed by a list whose
  // items show a checkbox (aria-label = calendar name) and the visible name.

  const SIDEBAR_SECTIONS = /^(my calendars|other calendars)$/i;

  function findSidebarCalendarLists(doc) {
    const out = [];
    const seen = new Set();
    const add = (el) => {
      if (el && !seen.has(el)) {
        seen.add(el);
        out.push(el);
      }
    };
    const isList = (el) => el && (el.getAttribute("role") === "list" || el.getAttribute("role") === "tree" || /^(UL|OL)$/.test(el.tagName));
    for (const el of doc.querySelectorAll('[aria-label], [role="heading"], h2, h3, h4, span, div')) {
      const name = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
      if (!SIDEBAR_SECTIONS.test(name)) continue;
      if (isList(el)) {
        add(el);
        continue;
      }
      // Header element: the list is inside it, a following sibling, or in the parent.
      let list = el.querySelector('[role="list"], [role="tree"], ul, ol');
      let sib = el.nextElementSibling;
      while (!list && sib) {
        if (isList(sib)) list = sib;
        else list = sib.querySelector('[role="list"], [role="tree"], ul, ol');
        sib = sib.nextElementSibling;
      }
      if (!list && el.parentElement) list = el.parentElement.querySelector('[role="list"], [role="tree"], ul, ol');
      add(list);
    }
    return out;
  }

  // Distinct calendar names shown in the sidebar lists, in order.
  function getSidebarCalendarNames(doc) {
    const names = [];
    const push = (value) => {
      const v = (value || "").replace(/\s+/g, " ").trim();
      if (v && !names.some((n) => n.toLowerCase() === v.toLowerCase())) names.push(v);
    };
    for (const list of findSidebarCalendarLists(doc)) {
      const items = list.querySelectorAll('[role="listitem"], [role="treeitem"], li');
      for (const item of items) {
        const box = item.querySelector('input[type="checkbox"][aria-label], [role="checkbox"][aria-label]');
        const label = box && box.getAttribute("aria-label");
        push(label && label.trim() ? label : item.textContent);
      }
    }
    return names;
  }

  const api = {
    accessibleName,
    isVisible,
    findCalendarPicker,
    findCalendarSummary,
    getCalendarSummaryText,
    isPickerOpen,
    listboxForPicker,
    getPickerOptions,
    getOptionText,
    getPickerValueText,
    findTitleInput,
    findQuickCreateDialog,
    isEventEditRoute,
    findFullEventEditor,
    isExistingEventEditor,
    findAddNotificationButton,
    findNotificationsList,
    getNotificationRows,
    getNotificationRemoveButton,
    getNotificationRowControls,
    getRowTimeInput,
    findAllDayCheckbox,
    isAllDayEditor,
    readNotificationRow,
    findSidebarCalendarLists,
    getSidebarCalendarNames,
  };
  GCD.selectors = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
