# M2: Automated verification harness

**Epic:** E1 · **Depends on:** M1

## Inputs
- M1 scaffold
- `docs/plan/verification.md` (full design)

## Goal
Make `npm test` the single auto-verification command: manifest check + unit
tests + Playwright E2E with the unpacked extension against local fixtures.

## Steps
1. `npm init -y`; set `"private": true`. Add dev dependency
   `@playwright/test` pinned to the current stable version (1.65.2 on
   2026-12-09). Run `npx playwright install chromium` once.
2. Scripts in `package.json`:
   - `"check:manifest": "node scripts/check-manifest.mjs"`
   - `"test:unit": "node --test tests/unit"`
   - `"test:e2e": "playwright test"`
   - `"test": "npm run check:manifest && npm run test:unit && npm run test:e2e"`
3. `playwright.config.js`: Chromium only, `testDir: "tests/e2e"`.
4. `tests/e2e/fixtures.js` (or a helper): launch a persistent context with
   `--disable-extensions-except=<ext>` and `--load-extension=<ext>`, resolve
   the extension id, and intercept `https://calendar.google.com/**` to serve
   local fixture HTML.
5. `tests/fixtures/grid.html`: minimal stand-in page (extended in M5/M6).
6. Smoke tests: extension loads (extension id found), fixture served under the
   calendar.google.com origin. One trivial unit test placeholder is fine.

## Acceptance criteria
- `npm test` runs all three stages and exits 0.
- Playwright loads the unpacked extension in its Chromium.
- Fixtures are served via interception for `https://calendar.google.com/*`,
  no network, no sign-in.

## Verification command
```
npm test
```

## Done when
`npm test` passes. Small commits, no co-author lines, no push, no version bumps
later. Update `docs/plan/status.md`.
