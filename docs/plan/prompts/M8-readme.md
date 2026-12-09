# M8: README

**Epic:** E4 · **Depends on:** M7, M12

## Inputs
- The working extension (M1–M7 and E5: M10–M12) and E2E fixtures

## Goal
Write `README.md` in Weng's format.

## Steps
1. Create `README.md` starting with the author line and badges exactly as
   below. The origin remote is
   `git@github.com:Siphon880gh/google-calendar-default.git`, so `REPO_NAME` is
   `google-calendar-default`.

   ```
   By Weng (Weng Fei Fung)
   ![Last Commit](https://img.shields.io/github/last-commit/Siphon880gh/google-calendar-default/main)
   <a target="_blank" href="https://github.com/Siphon880gh" rel="nofollow"><img src="https://img.shields.io/badge/GitHub--blue?style=social&logo=GitHub" alt="Github" data-canonical-src="https://img.shields.io/badge/GitHub--blue?style=social&logo=GitHub" style="max-width:8.5ch;"></a>
   <a target="_blank" href="https://www.linkedin.com/in/weng-fung/" rel="nofollow"><img src="https://img.shields.io/badge/LinkedIn-blue?style=flat&logo=linkedin&labelColor=blue" alt="Linked-In" data-canonical-src="https://img.shields.io/badge/LinkedIn-blue?style=flat&amp;logo=linkedin&amp;labelColor=blue" style="max-width:10ch;"></a>
   <a target="_blank" href="https://www.youtube.com/@WengTeachesCode/" rel="nofollow"><img src="https://img.shields.io/badge/Youtube-red?style=flat&logo=youtube&labelColor=red" alt="Youtube" data-canonical-src="https://img.shields.io/badge/Youtube-red?style=flat&amp;logo=youtube&amp;labelColor=red" style="max-width:10ch;"></a>
   ```

2. Short description: a Chrome extension that makes new events in Google
   Calendar on the web use your preferred calendar, in both the quick-create
   popup and the full event details page. Also mention "@time" notifications:
   titles containing e.g. "@12pm" get "1 hour before" and "5 minutes before"
   notifications added.
3. Detailed sections: Features, Install (load unpacked via
   `chrome://extensions` → Developer mode → Load unpacked), Usage (type the
   calendar name in the popup, turn the switch on), How it works (content
   script, ARIA-based selectors), Development & testing (`npm install`,
   `npx playwright install chromium`, `npm test`), Limitations (MVP scope;
   depends on Google Calendar's accessible markup). For "@time"
   notifications, document: supported token formats; the token only triggers
   notifications and doesn't change the start time or get removed from the
   title; notifications are added on the full event details page (quick-create:
   via "More options" or next time the event is edited); no duplicates; the
   on/off switch controls both features.
4. Screenshots in `docs/screenshots/`: popup with name + switch; quick-create
   with preferred calendar selected; full event page with preferred calendar
   selected; full event page with "@12pm" in the title and both notifications
   added. Capture with a Playwright script from the fixtures; label them as
   fixture captures if they are not from the real site. Embed them in the
   relevant sections.

## Acceptance criteria
- README opens with "By Weng (Weng Fei Fung)" followed by the four badges.
- Short description follows.
- Detailed sections exist and include at least 3 screenshots that exist on
  disk.

## Verification command
```
npm test
```
Plus a README check: first non-empty line is `By Weng (Weng Fei Fung)`, the
badge URLs are present, and every image referenced in README exists
(e.g. `node scripts/check-readme.mjs`, added in this milestone).

## Done when
Checks pass. Small commits, no co-author lines, no push. Update
`docs/plan/status.md`.
