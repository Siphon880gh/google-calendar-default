# M1: Extension scaffold & manifest

**Epic:** E1 · **Depends on:** none

## Inputs
- `docs/plan/epics-milestones.md` (M1 acceptance criteria)
- `docs/plan/verification.md`
- `AGENTS.md`

## Goal
Create a minimal Manifest V3 skeleton for "Google Calendar Default" that loads
unpacked in Chromium. No behavior yet.

## Steps
1. Create `manifest.json`:
   - `"manifest_version": 3`, `"name": "Google Calendar Default"`,
     `"version": "0.1.0"`, short description.
   - `"permissions": ["storage"]`.
   - `"action": { "default_popup": "src/popup/popup.html" }`.
   - `"content_scripts": [{ "matches": ["https://calendar.google.com/*"], "js": [...] }]`.
2. Create placeholder files: `src/popup/popup.html` (basic structure),
   `src/popup/popup.css`, `src/popup/popup.js`, `src/content/content.js`,
   `src/content/selectors.js`, `src/content/matcher.js`,
   `src/shared/settings.js`. Plain JS, no framework.
3. Optional: simple placeholder icons.
4. Add `.gitignore` for `node_modules/`, Playwright artifacts
   (`test-results/`, `playwright-report/`), OS files.
5. Add `scripts/check-manifest.mjs` (plain Node) per
   `docs/plan/verification.md` §1. If `package.json` doesn't exist yet, run it
   directly with `node scripts/check-manifest.mjs`.

## Acceptance criteria
- Valid MV3 manifest; name "Google Calendar Default"; `storage` permission;
  popup declared; content script matches `https://calendar.google.com/*`.
- Every file referenced by the manifest exists.
- No broad host permissions.

## Verification command
```
node scripts/check-manifest.mjs
```

## Done when
Verification passes. Commit in small steps (e.g. manifest + skeleton files,
then the check script). No co-author lines, no push. Update `docs/plan/status.md`.
