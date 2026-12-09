// Content script entry for https://calendar.google.com/*.
// All content-script files are plain scripts loaded in manifest order; they
// share one namespace object, globalThis.GCD (isolated from the page).
(function (root) {
  const GCD = root.GCD;
  const { selectors } = GCD;
  const MARKER = GCD.apply.MARKER;
  const SCAN_DEBOUNCE_MS = 100;

  let settings = { ...GCD.settings.DEFAULTS };
  let ready = false;
  let scanTimer = null;
  let scanning = false;
  let rescan = false;
  let lastHref = location.href;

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

  async function scan() {
    if (!ready) return;
    if (scanning) {
      rescan = true;
      return;
    }
    scanning = true;
    try {
      const dialog = selectors.findQuickCreateDialog(document);
      const editor = selectors.findFullEventEditor(document, location);
      clearStaleMarkers([dialog, editor].filter(Boolean));

      if (dialog) await GCD.apply.applyPreferredCalendar(dialog, settings);
      if (editor && !selectors.isExistingEventEditor(editor, location)) {
        await GCD.apply.applyPreferredCalendar(editor, settings);
      }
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

  // Popup changes apply to open tabs without a reload.
  GCD.settings.onSettingsChanged((updated) => {
    settings = updated;
    scheduleScan();
  });

  GCD.settings.getSettings().then((loaded) => {
    settings = loaded;
    ready = true;
    scan();
  });
})(globalThis);
