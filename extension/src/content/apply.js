// Shared routine: select the preferred calendar in an event UI's calendar
// picker (quick-create popup or full event details page).
(function (root) {
  const GCD = (root.GCD = root.GCD || {});
  const LOG_PREFIX = "[Google Calendar Default]";
  const MARKER = "data-gcd-calendar"; // set on the container once handled

  // Record "no such calendar" for the popup; clear it once a selection works.
  async function recordResult(state, wanted, knownNames) {
    if (!GCD.settings || !GCD.settings.setLastError) return;
    try {
      if (state === "no-match") {
        await GCD.settings.setLastError({ type: "no-such-calendar", name: wanted, calendars: knownNames || [] });
      } else if (state === "done") {
        const last = await GCD.settings.getLastError();
        if (last) await GCD.settings.setLastError(null);
      }
    } catch (_) {
      // Storage may be unavailable (e.g. extension reloaded); ignore.
    }
  }

  async function applyPreferredCalendar(container, settings) {
    const { matcher, selectors, actions } = GCD;
    if (!container || !settings || !settings.enabled) return "disabled";
    const wanted = settings.preferredCalendarName;
    if (!matcher.normalizeName(wanted)) return "no-name";
    if (container.hasAttribute(MARKER)) return "already-handled";

    let picker = selectors.findCalendarPicker(container);
    const summary = selectors.findCalendarSummary(container);
    const pickerVisible = !!(picker && selectors.isVisible(picker));
    const summaryVisible = !!(summary && selectors.isVisible(summary));
    // Neither the picker nor a collapsed summary row is visible yet (for
    // example while /r/eventedit?overrides=... is still mounting, or when a
    // hidden Calendar combobox sits in another tab). Wait for a later scan
    // without marking or warning.
    if (!pickerVisible && !summaryVisible) return "no-picker";

    container.setAttribute(MARKER, "pending");
    const finish = (state) => {
      container.setAttribute(MARKER, state);
      return state;
    };

    const current = picker ? selectors.getPickerValueText(picker) : selectors.getCalendarSummaryText(container);
    if (matcher.namesEqual(current, wanted)) return finish("done");

    // Real quick-create: the picker is hidden behind a collapsed calendar row.
    if (!pickerVisible) {
      actions.userClick(summary);
      picker = await actions.waitFor(() => {
        const p = selectors.findCalendarPicker(container);
        return p && selectors.isVisible(p) ? p : null;
      });
      if (!picker) {
        GCD.log.warn(`${LOG_PREFIX} Could not open the calendar picker; leaving the default calendar.`);
        return finish("no-picker");
      }
    }

    let openedByUs = false;
    if (!selectors.isPickerOpen(picker)) {
      actions.userClick(picker);
      openedByUs = true;
    }
    const options = await actions.waitFor(() => {
      const found = selectors.getPickerOptions(picker);
      return found.length ? found : null;
    });

    const match = options
      ? matcher.findMatchingOption(
          wanted,
          options.map((element) => ({ element, text: selectors.getOptionText(element) }))
        )
      : null;

    if (!match) {
      GCD.log.warn(`${LOG_PREFIX} No calendar named "${wanted}" was found; leaving the default calendar.`);
      if (openedByUs && selectors.isPickerOpen(picker)) actions.userClick(picker);
      const knownNames = options ? options.map((element) => selectors.getOptionText(element)) : [];
      await recordResult("no-match", wanted, knownNames);
      return finish("no-match");
    }

    actions.userClick(match.element);
    await recordResult("done", wanted);
    return finish("done");
  }

  const api = { applyPreferredCalendar, MARKER, LOG_PREFIX };
  GCD.apply = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
