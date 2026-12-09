// Popup: preferred calendar name + on/off switch, saved automatically.
(function () {
  const { getSettings, saveSettings } = globalThis.GCD.settings;
  const nameInput = document.getElementById("calendar-name");
  const enabledSwitch = document.getElementById("enabled");

  getSettings().then((settings) => {
    nameInput.value = settings.preferredCalendarName;
    enabledSwitch.checked = settings.enabled;
  });

  nameInput.addEventListener("input", () => {
    saveSettings({ preferredCalendarName: nameInput.value });
  });

  enabledSwitch.addEventListener("change", () => {
    saveSettings({ enabled: enabledSwitch.checked });
  });
})();
