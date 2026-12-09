// Content script entry for https://calendar.google.com/*.
// All content-script files are plain scripts loaded in manifest order; they
// share one namespace object, globalThis.GCD (isolated from the page).
(function (root) {
  const GCD = root.GCD;
  let settings = { ...GCD.settings.DEFAULTS };
  let ready = false;
  let scanTimer = null;

  async function scan() {
    if (!ready) return;
    const dialog = GCD.selectors.findQuickCreateDialog(document);
    if (dialog) await GCD.apply.applyPreferredCalendar(dialog, settings);

    const editor = GCD.selectors.findFullEventEditor(document, location);
    if (editor && !GCD.selectors.isExistingEventEditor(editor, location)) {
      await GCD.apply.applyPreferredCalendar(editor, settings);
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 100);
  }

  new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });

  GCD.settings.getSettings().then((loaded) => {
    settings = loaded;
    ready = true;
    scan();
  });
})(globalThis);
