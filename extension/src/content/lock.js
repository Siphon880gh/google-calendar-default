// Temporarily blocks the event form while "@time" notifications are synced, so
// the user can't type into half-updated rows. A transparent full-page overlay
// swallows the pointer, a capture listener swallows real (trusted) keyboard,
// paste and drop events, and the editor gets aria-busy. Our own synthetic
// events are not trusted, so they still pass. Always released: on done, on
// error, and after `maxMs` at the latest.
(function (root) {
  const GCD = (root.GCD = root.GCD || {});
  const ATTR = "data-gcd-lock";
  const MAX_MS = 6000;
  const BLOCKED = ["keydown", "keypress", "keyup", "beforeinput", "input", "paste", "cut", "drop"];

  function acquire(doc, editor, { maxMs = MAX_MS } = {}) {
    const overlay = doc.createElement("div");
    overlay.setAttribute(ATTR, "");
    overlay.setAttribute("aria-hidden", "true");
    overlay.title = "Updating notifications…";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:transparent;cursor:progress;pointer-events:auto;";
    const swallow = (event) => {
      if (!event.isTrusted) return; // our own synthetic events
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const wasBusy = editor ? editor.getAttribute("aria-busy") : null;
    let released = false;

    function release() {
      if (released) return;
      released = true;
      clearTimeout(timer);
      overlay.remove();
      for (const type of BLOCKED) doc.removeEventListener(type, swallow, true);
      if (editor) {
        if (wasBusy === null) editor.removeAttribute("aria-busy");
        else editor.setAttribute("aria-busy", wasBusy);
      }
    }

    (doc.body || doc.documentElement).append(overlay);
    for (const type of BLOCKED) doc.addEventListener(type, swallow, true);
    if (editor) editor.setAttribute("aria-busy", "true");
    const timer = setTimeout(release, maxMs);
    return { release, isReleased: () => released };
  }

  const api = { acquire, ATTR, MAX_MS };
  GCD.lock = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
