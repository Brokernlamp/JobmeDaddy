# Decisions

Record significant decisions here, newest first. Each entry should say what was decided, why, and what it affects.

### v1.0.0 ships only the Chrome extension; web app and sync removed
- Decided: the Next.js web app (`web/`), Supabase migrations (`supabase/`), sync and link code, and `docs/phase-2.md` are removed. The product is the Chrome extension only. Users install it from a release zip built by `npm run release` (`scripts/package.mjs`) and attached to the GitHub release.
- Why: user instruction "We only needs extension, no need of the webapp" and "We are only shipping chrome extension, user will download the release zip from github."
- Affects: T-024 to T-030, T-032, and T-033 (marked blocked, out of scope). The `Phase 2` decisions below are kept as history only.

### Phase 2 stack, scope, LLM billing, and free/pro split
- Decided:
  - Stack: Next.js (App Router, TypeScript) + Supabase (Auth with email/password & Google OAuth, Postgres, Storage).
  - Web app scope: dashboard-only for extension-scraped jobs and analytics (no built-in job search/browse).
  - LLM features: bundled in subscription via server-side API keys (never exposed to extension or client-side code).
  - Tier split: Free = sync, dashboard, CSV export, follow-up nudges; Pro = LLM resume tailoring, interview prep, rejection pattern detection, multi-resume profiles.
- Why: user confirmation on T-023 open questions from `docs/phase-2.md`.
- Affects: `docs/phase-2.md`, Milestone 1 (`T-024`) through Milestone 7 (`T-030`).

### Phase 2 started on branch `phase-2` with DevKit tracking and `brag` marketing skill
- Decided: Phase 2 (Web App + Extension Integration per `docs/phase-2.md`) is tracked in `.project-memory/` on branch `phase-2`. Marketing video generation uses `https://github.com/latent-spaces/brag`.
- Why: user instruction to track with DevKit, save the `brag` skill reference, and isolate Phase 2 work on a new branch.
- Affects: `docs/phase-2.md`, `.project-memory/`, branch `phase-2`.

### Side panel replaces the popup; auto-open only on listed job hosts
- Decided: the popup is removed. The side panel shows job details. Auto-open runs only on the Greenhouse, Lever, Naukri, and Indeed hosts (`src/content/index.js:10`). Other sites use the toolbar icon (`activeTab`).
- Why: the content scripts and host permissions are limited to these hosts (`extension/manifest.json`). This replaces the v1 on-demand assumption in `PROGRESS.md`.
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
- Decided: scoring is local and rule-based. Unknown skills get 0.5 neutral credit (`src/core/matching.js:8`). Embedding matching is deferred (`PROGRESS.md`, Phases v2).
- Why: the README says the resume stays on the device, and no network calls exist in `src/`.
- Affects: `src/core/matching.js`.

### Resume stored locally, parsed on the Options page
- Decided: the resume is stored as base64 in `chrome.storage.local` (`src/shared/storage.js:3`). PDF and DOCX parsing run only on the Options page (`src/options/options.js:2`), not in the content script.
- Affects: `src/shared/storage.js`, `src/core/extract-text.js`, `src/options/`.

### Vanilla JavaScript with esbuild and no framework
- Decided: plain ES modules, no UI framework. `build.mjs` bundles with esbuild.
- Affects: `package.json`, `build.mjs`.

### Node built-in test runner; DOM modules untested
- Decided: tests use `node --test` on pure logic modules. A jsdom dependency is not added (`PROGRESS.md`, Tests section).
- Affects: `package.json`, `test/`.

### Workday is out of scope for now
- Decided: Workday is deferred (`PROGRESS.md`, Phases v2).
- Affects: `src/adapters/sites.js`.
