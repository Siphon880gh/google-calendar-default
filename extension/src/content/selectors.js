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

  function findCalendarPicker(container) {
    if (!container) return null;
    for (const el of container.querySelectorAll(PICKER_CANDIDATES)) {
      if (CALENDAR_NAME.test(accessibleName(el)) && isVisible(el)) return el;
    }
    return null;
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

  // Quick-create popup: a visible dialog with an event title field and a calendar picker.
  function findQuickCreateDialog(doc) {
    for (const dialog of doc.querySelectorAll('[role="dialog"]')) {
      if (isVisible(dialog) && findTitleInput(dialog) && findCalendarPicker(dialog)) return dialog;
    }
    return null;
  }

  function isEventEditRoute(location) {
    return /\/eventedit(\/|$)/.test(location.pathname);
  }

  // Full event details page: the event-edit route's main region (or body).
  function findFullEventEditor(doc, location) {
    if (!isEventEditRoute(location)) return null;
    const candidates = [...doc.querySelectorAll('[role="main"]'), doc.body];
    for (const el of candidates) {
      if (el && findTitleInput(el) && findCalendarPicker(el)) return el;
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
  // Implemented in M11.

  const api = {
    accessibleName,
    isVisible,
    findCalendarPicker,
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
  };
  GCD.selectors = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
