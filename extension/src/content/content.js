// Content script entry for https://calendar.google.com/*.
// All content-script files are plain scripts loaded in manifest order; they
// share one namespace object, globalThis.GCD (isolated from the page).
(function (root) {
  const GCD = root.GCD;
  const { selectors } = GCD;
  const MARKER = GCD.apply.MARKER;
  const SCAN_DEBOUNCE_MS = 100;
  const TITLE_DEBOUNCE_MS = 300;

  let settings = { ...GCD.settings.DEFAULTS };
  let atTimeNotifications = null; // [{ amount, unit }] from storage; null = defaults
  let ready = false;
  let scanTimer = null;
  let scanning = false;
  let rescan = false;
  let lastHref = location.href;
  let titleTimer = null;
  // Per full-editor "@time" state: { href, done, busy, token }. Syncs once per
  // editor session while the token stays the same; resets when the token is
  // removed or changed, or the editor/route changes.
  const notifyState = new WeakMap();

  // Forget handled markers on UIs that are gone, so a new-event UI opened later
  // is handled again. A route change (SPA navigation) resets everything.
  function clearStaleMarkers(activeContainers) {
    const routeChanged = location.href !== lastHref;
    lastHref = location.href;
    for (const el of document.querySelectorAll(`[${MARKER}]`)) {
      if (el.getAttribute(MARKER) === "pending") continue;
      if (routeChanged || !activeContainers.includes(el)) el.removeAttribute(MARKER);
    }
  }

  // "@time" notifications on the full event details page (new or existing
  // events). The title, start time and other fields are never modified.
  async function checkTitle(editor) {
    if (!editor || !settings.enabled) return;
    const title = selectors.findTitleInput(editor);
    if (!title) return;
    let state = notifyState.get(editor);
    if (!state || state.href !== location.href) {
      state = { href: location.href, done: false, busy: false };
      notifyState.set(editor, state);
    }
    const token = GCD.timeToken.getTimeToken(title.value);
    if (!token) {
      state.done = false;
      state.token = null;
      return;
    }
    // Runs once per open and again only when the token itself changes
    // (@12pm -> @1pm) or was removed and typed again; not on every keystroke.
    if ((state.done && state.token === token) || state.busy) return;
    state.busy = true;
    try {
      await GCD.notifications.ensureAtTimeNotifications(editor, atTimeNotifications, {
        existing: selectors.isExistingEventEditor(editor, location),
      });
      state.done = true;
      state.token = token;
    } finally {
      state.busy = false;
    }
  }

  // Remember the calendar names shown in Calendar's left sidebar, so the popup
  // can warn when the typed name doesn't exist.
  async function syncSidebarCalendars() {
    const names = selectors.getSidebarCalendarNames(document);
    if (names.length) await GCD.settings.saveKnownCalendars(names);
  }

  async function scan() {
    if (!ready) return;
    if (scanning) {
      rescan = true;
      return;
    }
    scanning = true;
    try {
      await syncSidebarCalendars();
      const dialog = selectors.findQuickCreateDialog(document);
      const editor = selectors.findFullEventEditor(document, location);
      clearStaleMarkers([dialog, editor].filter(Boolean));

      if (dialog) await GCD.apply.applyPreferredCalendar(dialog, settings);
      if (editor && !selectors.isExistingEventEditor(editor, location)) {
        await GCD.apply.applyPreferredCalendar(editor, settings);
      }
      if (editor) await checkTitle(editor);
    } catch (err) {
      console.warn(`${GCD.apply.LOG_PREFIX} Skipped this event form:`, err);
    } finally {
      scanning = false;
      if (rescan) {
        rescan = false;
        scheduleScan();
      }
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, SCAN_DEBOUNCE_MS);
  }

  // One debounced observer covers both the quick-create popup and the full
  // event details page (including SPA navigations).
  new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });

  // Typing or pasting in the full editor's title (no DOM mutation happens).
  document.addEventListener(
    "input",
    (event) => {
      if (!ready) return;
      const editor = selectors.findFullEventEditor(document, location);
      if (!editor || selectors.findTitleInput(editor) !== event.target) return;
      clearTimeout(titleTimer);
      titleTimer = setTimeout(() => {
        checkTitle(editor).catch((err) => console.warn(`${GCD.apply.LOG_PREFIX} Skipped notifications:`, err));
      }, TITLE_DEBOUNCE_MS);
    },
    true
  );

  // Popup changes apply to open tabs without a reload.
  GCD.settings.onSettingsChanged((updated) => {
    settings = updated;
    scheduleScan();
  });

  // Changes to the configured @time notifications apply to open tabs too.
  GCD.settings.onStorageChanged((keys) => {
    if (keys.includes(GCD.settings.KEYS.atTimeNotifications)) loadAtTimeNotifications();
  });

  async function loadAtTimeNotifications() {
    atTimeNotifications = await GCD.settings.getAtTimeNotifications();
  }

  Promise.all([GCD.settings.getSettings(), loadAtTimeNotifications()]).then(([loaded]) => {
    settings = loaded;
    ready = true;
    scan();
  });
})(globalThis);
