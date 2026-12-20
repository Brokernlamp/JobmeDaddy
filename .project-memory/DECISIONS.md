# Decisions

Record significant decisions here, newest first. Each entry should say what was decided, why, and what it affects.

### v1.0.0 ships only the Chrome extension; web app and sync removed
- Decided: the Next.js web app (`web/`), Supabase migrations (`supabase/`), sync and link code, and `docs/phase-2.md` are removed. The product is the Chrome extension only. Users install it from a release zip built by `npm run release` (`scripts/package.mjs`) and attached to the GitHub release.
- Why: user instruction "We only needs extension, no need of the webapp" and "We are only shipping chrome extension, user will download the release zip from github."
- Affects: web-app tasks T-024 to T-027 and T-029 to T-030 were removed from NEXT.md. The extension-to-app linking tasks were dropped with the web app.

### Side panel replaces the popup; auto-open on job hosts
- Decided: the toolbar icon shows or hides the side panel (`extension/manifest.json` has no popup). Greenhouse and Lever always auto-open the panel. Naukri and Indeed auto-open only on a single posting, not on search results (`src/content/index.js:6-8`).
- Why: the content scripts and host permissions are limited to these hosts (`extension/manifest.json`).
- Affects: `extension/manifest.json`, `src/content/index.js`, `src/panel/`.

### Autofill never submits and never clicks buttons
- Decided: autofill fills fields only. No code path clicks submit.
- Why: `src/content/dom-fill.js:167` says so, and the README states it.
- Affects: `src/content/dom-fill.js`.

### Sensitive fields are never auto-filled or learned
- Decided: demographic, pay, referral source, legal, DOB/SSN, work authorization, and password/captcha fields are skipped (`src/core/field-rules.js:4-14`). Captured answers exclude `skip` and `resume` (`src/core/learned.js:92`).
- Affects: `src/core/field-rules.js`, `src/core/learned.js`, `src/content/learn.js`.

### Learned answers must be confirmed before reuse
- Decided: only confirmed learned answers are reused (`src/core/learned.js:59-64`). A confirmed answer overrides profile rules but never overrides a sensitive skip (`src/content/dom-fill.js:168`).
- Affects: `src/core/learned.js`, `src/content/dom-fill.js`.

### Checkboxes and radio groups are never filled
- Decided: they are reported for review instead (`src/content/dom-fill.js:143`). Chat-style inputs are typed into but never sent or file-attached.
- Affects: `src/content/dom-fill.js`, `src/content/field-dom.js:5`.

### Local, rule-based matching with no API
- Decided: scoring is local and rule-based. Unknown skills get 0.5 neutral credit (`src/core/matching.js:8`). Embedding matching is not built, because it would send resume text off the device.
- Why: the README says the resume stays on the device. The only `fetch(` in `src/` is the optional Gemini call (`src/background/gemini-client.js`).
- Affects: `src/core/matching.js`.

### Resume stored locally, parsed on the Options page
- Decided: the resume is stored as base64 in `chrome.storage.local` (`src/shared/storage.js:3`). PDF and DOCX parsing run only on the Options page (`src/options/options.js:2`), not in the content script.
- Affects: `src/shared/storage.js`, `src/core/extract-text.js`, `src/options/`.

### Vanilla JavaScript with esbuild and no framework
- Decided: plain ES modules, no UI framework. `build.mjs` bundles with esbuild.
- Affects: `package.json`, `build.mjs`.

### Node built-in test runner; DOM modules untested
- Decided: tests use `node --test` on pure logic modules. A jsdom dependency is not added.
- Affects: `package.json`, `test/`.

### Workday is deferred
- Decided: Workday is not supported in v1.0.0. Support is tracked as T-028 in NEXT.md.
- Affects: `src/adapters/sites.js`.

### Gemini is optional BYOK, used only for outreach drafts
- Decided: the user's own Gemini key is stored in `chrome.storage.local` and is used only for cold-email and LinkedIn query generation. Without a key, outreach uses a built-in template (`src/background/gemini-client.js`, `src/options/options.js:236`).
- Why: the README privacy section says the only outside request is to Gemini, and only with the user's own key.
- Affects: `src/background/gemini-client.js`, `src/options/options.js`, `extension/manifest.json`.

### Outreach opens Gmail drafts and never sends
- Decided: outreach opens a Gmail compose window with the draft and resume attached. The user presses Send (`src/background/service-worker.js:107`, `src/core/outreach.js`).
- Affects: `src/background/service-worker.js`, `src/core/outreach.js`.
