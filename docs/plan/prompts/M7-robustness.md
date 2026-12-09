# M7: Robustness & live settings changes

**Epic:** E3 · **Depends on:** M5, M6

## Inputs
- Quick-create (M5) and full event page (M6) behavior

## Goal
Make detection reliable and efficient across both UIs, and make popup changes
apply to already-open Google Calendar tabs.

## Steps
1. Use a single `MutationObserver` on `document.body`, debounced (e.g.
   50–150 ms), that checks for a newly appeared quick-create dialog or full
   event editor. Also run one check on load. No polling intervals.
2. Clean up handled markers when a UI closes, so reopening a new-event UI is
   handled again.
3. Cache settings in the content script and update the cache via
   `chrome.storage.onChanged`, so toggling the switch or changing the name in
   the popup affects the next new-event UI without reloading the tab.
4. Guard all DOM work in try/catch that logs a warning rather than throwing
   into the page.

## Acceptance criteria
- One observer, debounced, covering both UIs.
- Settings changes apply live to open tabs.
- No uncaught content-script errors in any fixture scenario.
- All earlier E2E scenarios still pass.

## Verification command
```
npm test
```
E2E scenarios 10–11 in `docs/plan/verification.md`.

## Done when
`npm test` passes. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
