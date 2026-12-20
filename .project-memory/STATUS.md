# Status

## Current state

The extension is at v1.0.2 on `phase-2` and `main`. v1.0.2 includes the score-style fix from `30a033b`. The web app and sync were removed. The release zip is built with `npm run release`. Features are built and unit-tested. `npm test` passes 101/101 tests.

In progress or blocked:
- Glassdoor scoring, form auto-detect on any site, outreach generic drafts and bulk batches, and memory drag-and-drop are implemented but not committed or verified live (T-036 to T-039).
- Live browser checks are not done: loading `dist/` unpacked in Chrome, Greenhouse and Lever autofill, Indeed and Naukri listing checks, and the toolbar icon on non-job pages (T-013, T-014, T-016).
- Naukri chat-box selectors are blocked until the live drawer's markup is provided (T-015).
- Product decisions still need confirmation (T-017).
- The GitHub Release for v1.0.2 is created manually from `release/JobMeDaddy-v1.0.2.zip`.

## Git snapshot

<!-- devkit:begin git-snapshot -->
- Branch: phase-2
- Latest commit: a557ba1
- Uncommitted changes: 0
- Recent commits:
  - a557ba1 chore: release v1.0.2
  - c1f2f3b Add Glassdoor scoring, form auto-detect, outreach and memory drop
  - 30a033b fix(panel): restore match score colors and styles
  - f05369c chore: release v1.0.1
  - b691e54 fix: keep the panel open on Naukri pages with a chat widget
<!-- devkit:end git-snapshot -->
