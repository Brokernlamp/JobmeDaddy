# Status

## Current state

The extension is at v1.0.1 on `phase-2`. The v1.0.1 release zip is missing the score-style fix from `30a033b`. The web app and sync were removed. The release zip is built with `npm run release`. Features are built and unit-tested. `npm test` passes 101/101 tests.

In progress or blocked:
- Glassdoor scoring, form auto-detect on any site, outreach generic drafts and bulk batches, and memory drag-and-drop are implemented but not committed or verified live (T-036 to T-039).
- Live browser checks are not done: loading `dist/` unpacked in Chrome, Greenhouse and Lever autofill, Indeed and Naukri listing checks, and the toolbar icon on non-job pages (T-013, T-014, T-016).
- Naukri chat-box selectors are blocked until the live drawer's markup is provided (T-015).
- Product decisions still need confirmation (T-017).
- The GitHub Release for v1.0.1 is created manually from `release/JobMeDaddy-v1.0.1.zip`.

## Git snapshot

<!-- devkit:begin git-snapshot -->
- Branch: phase-2
- Latest commit: 30a033b
- Uncommitted changes: 25
- Recent commits:
  - 30a033b fix(panel): restore match score colors and styles
  - f05369c chore: release v1.0.1
  - b691e54 fix: keep the panel open on Naukri pages with a chat widget
  - 2fd051d fix: show a badge when the toolbar icon cannot open the panel
  - a4f06df chore: remove non-product files for v1.0.0 release
<!-- devkit:end git-snapshot -->
