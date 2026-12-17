// Content script entry for https://calendar.google.com/*.
// All content-script files are plain scripts loaded in manifest order; they
// share one namespace object, globalThis.GCD (isolated from the page).
(function (root) {
  const GCD = root.GCD;
  const { selectors } = GCD;
  const MARKER = GCD.apply.MARKER;
  const SCAN_DEBOUNCE_MS = 100;

  let settings = { ...GCD.settings.DEFAULTS };
  let atTimeNotifications = null; // [{ amount, unit }] from storage; null = defaults
  let timeTokenStyle = "time"; // "time" (plain, default) or "atTime"
  let ready = false;
  let scanTimer = null;
  let scanning = false;
  let rescan = false;
  let lastPath = location.pathname;
  let titleTimer = null;
  let pickerRetries = 0;
  const MAX_PICKER_RETRIES = 12;
  let observer = null;
  let offSettings = null;
  let offStorage = null;
  // Per full-editor "@time" state: { path, done, busy, token }. Syncs once per
  // editor session while the token stays the same; resets when the token is
  // removed or changed, or the editor/route changes.
  const notifyState = new WeakMap();

  function isContextValid() {
    try {
      return !!(root.chrome && root.chrome.runtime && root.chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function isContextInvalidatedError(err) {
    return !isContextValid() || /Extension context invalidated/i.test(String((err && err.message) || err || ""));
  }

  // Stop observing once the extension has been reloaded or removed, so an open
  // Calendar tab never logs "Extension context invalidated." warnings.
  function teardown() {
    ready = false;
    clearTimeout(scanTimer);
    clearTimeout(titleTimer);
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    document.removeEventListener("focusout", onFocusOut, true);
    if (offSettings) {
      offSettings();
      offSettings = null;
    }
    if (offStorage) {
      offStorage();
      offStorage = null;
    }
  }

  // Forget handled markers on UIs that are gone, so a new-event UI opened later
  // is handled again. Compare pathname (not href) so query-string updates like
  // /r/eventedit?overrides=... do not clear markers and re-run on the same form.
  function clearStaleMarkers(activeContainers) {
    const routeChanged = location.pathname !== lastPath;
    if (routeChanged) pickerRetries = 0;
    lastPath = location.pathname;
    for (const el of document.querySelectorAll(`[${MARKER}]`)) {
      if (el.getAttribute(MARKER) === "pending") continue;
      if (routeChanged || !activeContainers.includes(el)) el.removeAttribute(MARKER);
    }
  }

  // "@time" notifications on the full event details page (new or existing
  // events). The title, start time and other fields are never modified.
  async function checkTitle(editor, forced = false) {
    if (!editor || !settings.enabled || !isContextValid()) return;
    const title = selectors.findTitleInput(editor);
    if (!title) return;
    let state = notifyState.get(editor);
    if (!state || state.path !== location.pathname) {
      state = { path: location.pathname, done: false, busy: false };
      notifyState.set(editor, state);
    }
    const token = GCD.timeToken.getTimeToken(title.value, timeTokenStyle);
    if (!token) {
      state.done = false;
      state.token = null;
      return;
    }
    // Wait until the user leaves the title field (blur) instead of acting
    // while they type.
    if (!forced && document.activeElement === title) return;
    // Runs once per open and again only when the token itself changes
    // (12pm -> 1pm) or was removed and typed again; not on every keystroke.
    if ((state.done && state.token === token) || state.busy) return;
    state.busy = true;
    // Lock the form while notifications are changed; always released (done,
    // error, or after the lock's own time limit).
    const lock = GCD.lock.acquire(document, editor);
    try {
      await GCD.notifications.ensureAtTimeNotifications(editor, atTimeNotifications, {
        existing: selectors.isExistingEventEditor(editor, location),
        tokenMinutes: GCD.timeToken.getTokenMinutes(title.value, timeTokenStyle),
        shouldStop: () => lock.isReleased() || !isContextValid(),
      });
      state.done = true;
      state.token = token;
    } finally {
      lock.release();
      state.busy = false;
    }
  }

  // Remember the calendar names shown in Calendar's left sidebar, so the popup
  // can warn when the typed name doesn't exist.
  async function syncSidebarCalendars() {
    if (!isContextValid()) {
      teardown();
      return;
    }
    const names = selectors.getSidebarCalendarNames(document);
    if (names.length) await GCD.settings.saveKnownCalendars(names);
  }

  async function scan() {
    if (!ready) return;
    if (!isContextValid()) {
      teardown();
      return;
    }
    if (scanning) {
      rescan = true;
      return;
    }
    scanning = true;
    try {
      await syncSidebarCalendars();
      if (!isContextValid()) {
        teardown();
        return;
      }
      const dialog = selectors.findQuickCreateDialog(document);
      const editor = selectors.findFullEventEditor(document, location);
      clearStaleMarkers([dialog, editor].filter(Boolean));

      let pendingPicker = false;
      if (dialog) {
        if ((await GCD.apply.applyPreferredCalendar(dialog, settings)) === "no-picker") pendingPicker = true;
      }
      if (editor && !selectors.isExistingEventEditor(editor, location)) {
        if ((await GCD.apply.applyPreferredCalendar(editor, settings)) === "no-picker") pendingPicker = true;
      }
      if (pendingPicker && pickerRetries < MAX_PICKER_RETRIES) {
        pickerRetries += 1;
        rescan = true;
      } else if (!pendingPicker) {
        pickerRetries = 0;
      }
      if (editor) await checkTitle(editor);
    } catch (err) {
      if (isContextInvalidatedError(err)) teardown();
      else GCD.log.warn(`${GCD.apply.LOG_PREFIX} Skipped this event form:`, err);
    } finally {
      scanning = false;
      if (rescan && ready && isContextValid()) {
        rescan = false;
        scheduleScan(pickerRetries > 0 ? 250 : SCAN_DEBOUNCE_MS);
      } else {
        rescan = false;
      }
    }
  }

  function scheduleScan(delay = SCAN_DEBOUNCE_MS) {
    if (!isContextValid()) {
      teardown();
      return;
    }
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, delay);
  }

  // The @time sync runs when the title field loses focus, not while typing.
  function onFocusOut(event) {
    if (!ready) return;
    if (!isContextValid()) {
      teardown();
      return;
    }
    const editor = selectors.findFullEventEditor(document, location);
    if (!editor || selectors.findTitleInput(editor) !== event.target) return;
    clearTimeout(titleTimer);
    titleTimer = setTimeout(() => {
      if (!isContextValid()) {
        teardown();
        return;
      }
      checkTitle(editor, true).catch((err) => {
        if (isContextInvalidatedError(err)) teardown();
        else GCD.log.warn(`${GCD.apply.LOG_PREFIX} Skipped notifications:`, err);
      });
    }, 50);
  }

  // One debounced observer covers both the quick-create popup and the full
  // event details page (including SPA navigations).
  observer = new MutationObserver(scheduleScan);
  observer.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("focusout", onFocusOut, true);

  // Popup changes apply to open tabs without a reload.
  offSettings = GCD.settings.onSettingsChanged((updated) => {
    if (!isContextValid()) {
      teardown();
      return;
    }
    settings = updated;
    scheduleScan();
  });

  // Changes to the configured @time notifications apply to open tabs too.
  offStorage = GCD.settings.onStorageChanged((keys) => {
    if (!isContextValid()) {
      teardown();
      return;
    }
    if (keys.includes(GCD.settings.KEYS.atTimeNotifications)) loadAtTimeNotifications();
    if (keys.includes(GCD.settings.KEYS.timeTokenStyle)) loadTimeTokenStyle();
  });

  async function loadAtTimeNotifications() {
    if (!isContextValid()) return;
    atTimeNotifications = await GCD.settings.getAtTimeNotifications();
  }

  async function loadTimeTokenStyle() {
    if (!isContextValid()) return;
    timeTokenStyle = await GCD.settings.getTimeTokenStyle();
    scheduleScan(); // re-check open editors with the new style
  }

  Promise.all([GCD.settings.getSettings(), loadAtTimeNotifications(), loadTimeTokenStyle()])
    .then(([loaded]) => {
      if (!isContextValid()) {
        teardown();
        return;
      }
      settings = loaded;
      ready = true;
      scan();
    })
    .catch((err) => {
      if (isContextInvalidatedError(err)) teardown();
      else GCD.log.warn(`${GCD.apply.LOG_PREFIX} Skipped this event form:`, err);
    });
})(globalThis);
