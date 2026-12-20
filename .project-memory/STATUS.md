# Status

## Current state

v1.0.0 is the Chrome extension only. The web app and sync were removed. The release zip is built with `npm run release`. Features are built and unit-tested. The extension has not yet been verified in a live browser. `npm test` passes 93/93 tests.

In progress or blocked:
- Live browser checks are not done: loading `dist/` unpacked in Chrome, Greenhouse and Lever autofill, Indeed and Naukri listing checks, and the toolbar icon on non-job pages (T-013, T-014, T-016).
- Naukri chat-box selectors are blocked until the live drawer's markup is provided (T-015).
- Product decisions still need confirmation (T-017).
- The GitHub Release for v1.0.0 is created manually from `release/JobMeDaddy-v1.0.0.zip`.

## Git snapshot

<!-- devkit:begin git-snapshot -->
- Branch: phase-2
- Latest commit: 5a26b26
- Uncommitted changes: 7
- Recent commits:
  - 5a26b26 release: ship Chrome extension v1.0.0 only
  - f5e0508 feat(phase-2): web app, auto-sync, UI/UX redesign, Naukri fixes, and LinkedIn outreach
  - b1939a0 first commit
<!-- devkit:end git-snapshot -->
