# Next

Work queue for people and AI agents. Each task uses the format below.

<!--
Task format (this comment is ignored by the parser):

### T-001: Short title
- Status: todo | in-progress | done | blocked
- Priority: P0 | P1 | P2 | P3
- Origin: confirmed | inferred | optional
- Depends on: none | T-000, T-002
- Files: src/example.ts
- Acceptance: What "done" means.
-->

### T-001: Build V1 scaffold, parser, scrapers, matching, autofill, and UI (phases 0 to 6)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: package.json, build.mjs, extension/manifest.json, src/core/, src/adapters/sites.js, src/content/, src/options/
- Acceptance: PROGRESS.md marks phases 0 to 6 done, and `npm run build` succeeds.

### T-002: Side panel with auto-show on job hosts (V2-1)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: extension/manifest.json, src/content/index.js, src/panel/panel.js
- Acceptance: the panel slides in on listed job hosts, the toolbar icon toggles it elsewhere, and shadow DOM isolates host CSS (checked on a local page).

### T-003: Learned-field capture and review section (V2-2, V2-3)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-002
- Files: src/core/learned.js, src/shared/learned-store.js, src/content/learn.js, src/panel/
- Acceptance: a trusted edit stores one unconfirmed entry, sensitive fields are not stored, confirmed entries fill matching fields, and confirm, edit, and delete persist (checked on a local stub page).

### T-004: Matching refinement for seniority and adjacent skills (V2-4)
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-001
- Files: src/core/matching.js, test/matching.test.js
- Acceptance: seniority feeds the experience score, adjacent skills earn 75% credit and are listed as transferable, and the matching tests pass.

### T-005: JSON-LD salary and re-scan on URL change (V2-5)
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-001
- Files: src/adapters/sites.js, src/content/index.js
- Acceptance: salary is read from JSON-LD `baseSalary`, empty title, company, and salary fall back to JSON-LD, and the panel re-scans on URL change in the top frame.

### T-006: Autofill for varied form controls (V2-6)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: src/content/dom-fill.js, src/content/field-dom.js, src/core/field-rules.js
- Acceptance: native inputs, selects, comboboxes, and plain-text labels fill on a stub page; pay, work-authorization, and veteran questions are skipped; submit is not clicked.

### T-007: Naukri and Indeed adapters and listing ranker (V2-7)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: src/adapters/sites.js, src/content/, test/listing-rank.test.js
- Acceptance: "Sort by match" reorders cards and "Show original order" restores them, unscored cards stay unscored, and a live Naukri search and Naukri detail page were read.

### T-008: UI polish and scoring fix (V2-8)
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-002
- Files: src/panel/, src/options/, src/core/matching.js, src/adapters/sites.js
- Acceptance: a page with no skill list no longer scores 100 (max is about 70), the Indeed `/viewjob` adapter reads the live page, and Escape closes the panel when focus is inside it.

### T-009: Panel layout and usability (V2-11)
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-002
- Files: src/panel/panel-template.js, src/panel/panel.js, src/panel/render.js
- Acceptance: the header and Autofill footer stay visible, the apply card appears only after a tracker or fill report, and the stub-page check passes at 300 px panel width.

### T-010: Application tracker and selection rate (V2-10)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-002
- Files: src/core/selection.js, src/shared/applications-store.js, test/selection.test.js
- Acceptance: "Mark as applied" saves the job, status changes persist, the rate counts Interview and Offer over decided applications, and per-band rates show after 3 decided apps.

### T-011: Naukri filter and skill gaps (V2-12)
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-007, T-010
- Files: src/core/listing-filter.js, src/core/skill-gap.js, test/listing-filter.test.js, test/skill-gap.test.js
- Acceptance: the 40, 60, and 80 score filter hides and restores cards, "Hide jobs I applied to" uses the tracker, and "Add to my skills" updates only the profile.

### T-012: Naukri chatbot drawer handling (V2-13)
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-006
- Files: src/core/chat.js, src/content/dom-fill.js, src/content/field-dom.js, test/chat.test.js
- Acceptance: the resume is no longer attached to the chat input, chat boxes are typed into but never sent, and chat answers are not learned (checked on a stub page).

### T-013: Load dist/ unpacked in Chrome and check the extension shell
- Status: todo
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: dist/, extension/manifest.json, src/panel/panel.js, src/options/options.js
- Acceptance: the extension loads with no errors, the pdf.js worker loads under the extension CSP, the toolbar icon opens the panel on a non-job page, and Re-upload opens Options.

### T-014: Verify Greenhouse and Lever scan and autofill on live pages
- Status: todo
- Priority: P1
- Origin: confirmed
- Depends on: T-006, T-013
- Files: src/adapters/sites.js, src/content/dom-fill.js
- Acceptance: SCAN and AUTOFILL work on one live Greenhouse job and one live Lever job, submit is not clicked, and any selector fixes are logged in PROGRESS.md.

### T-015: Confirm Naukri chat drawer selectors
- Status: blocked
- Priority: P1
- Origin: confirmed
- Depends on: T-012
- Files: src/core/chat.js, src/content/field-dom.js
- Acceptance: the live drawer's outerHTML is provided, and the chat box, file input, and option chips are confirmed. Blocked until the user sends the outerHTML.

### T-016: Verify Naukri and Indeed tracker, filter, and listing flows live
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: T-007, T-010, T-011
- Files: src/adapters/sites.js, src/panel/panel.js
- Acceptance: "Mark as applied", the hide-applied filter, and cards loaded by scrolling are confirmed on live pages, and a second Indeed job with a real skill list is checked.

### T-017: Decide the open product questions in PROGRESS.md
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: PROGRESS.md, .project-memory/DECISIONS.md
- Acceptance: the user answers each item under Open decisions, including the target site list, generic Naukri chip weighting, the no-skill scoring option, the selection-rate definition, the 40, 60, and 80 cut-offs, and chat auto-send and learning. Each answer is recorded in DECISIONS.md.

### T-018: Check the resume parser on several real resumes
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: src/core/extract-text.js, test/resume-parser.test.js, test/pdf-lines.test.js
- Acceptance: skills, titles, and dates are checked on a set of real resumes, including a multi-column PDF, and failures are recorded in KNOWN_ISSUES.md.

### T-019: Fix the cross-frame write race on learnedFields
- Status: todo
- Priority: P3
- Origin: confirmed
- Depends on: none
- Files: src/shared/learned-store.js
- Acceptance: concurrent writes from two frames both persist, with a test that covers the race.

### T-020: Final verification of phases 0 to 7
- Status: in-progress
- Priority: P1
- Origin: confirmed
- Depends on: T-013, T-014
- Files: PROGRESS.md
- Acceptance: the live checks in T-013 and T-014 pass, and phase 7 in PROGRESS.md is marked done.

### T-021: Add jsdom tests for DOM autofill (optional)
- Status: todo
- Priority: P3
- Origin: optional
- Depends on: none
- Files: src/content/dom-fill.js, test/
- Acceptance: the user approves adding jsdom as a dev dependency, and the autofill logic is covered by tests.

### T-022: Decide on scoring Indeed search cards and building a saved-jobs tracker (optional)
- Status: todo
- Priority: P3
- Origin: optional
- Depends on: T-017
- Files: src/adapters/sites.js, PROGRESS.md
- Acceptance: the user decides whether to score Indeed search cards (one fetch per job) and whether to build a saved-jobs tracker, and the decision is recorded in DECISIONS.md.

### T-023: Resolve Phase 2 architecture and product open questions
- Status: done
- Priority: P0
- Origin: confirmed
- Depends on: none
- Files: removed in v1.0.0 (see DECISIONS.md). Previously: docs/phase-2.md, .project-memory/DECISIONS.md
, DB, auth, web framework, LLM provider), free vs. paid split, data retention, and web app scope are decided and recorded in DECISIONS.md.

### T-024: Phase 2 Milestone 1 — Auth + sync skeleton
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-023
- Files: removed in v1.0.0 (see DECISIONS.md). Previously: supabase/migrations/0001_phase2_init.sql, web/, src/core/sync.js, src/shared/sync-store.js, src/background/sync-client.js, src/background/service-worker.js, extension/link.html, src/link/link.js, src/panel/
- Acceptance: web app sign-up/in (email/password + Google OAuth), extension linking flow storing refresh token in `chrome.storage.local` (service worker only), and two-way sync of resumes, applications, and learned answers with last-write-wins and sync status indicator.

### T-025: Phase 2 Milestone 2 — Web dashboard v1 + CSV export
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-024
- Files: removed in v1.0.0 (see DECISIONS.md). Previously: web/src/lib/dashboard/applications.ts, web/src/app/api/applications/[id]/route.ts, web/src/app/api/applications/export/route.ts, web/src/app/dashboard/applications-table.tsx, web/src/app/dashboard/page.tsx
- Acceptance: web dashboard mirrors tracked applications from the database, supports status updates, and exports application history to CSV.

### T-026: Phase 2 Milestone 3 — Follow-up nudges engine
- Status: blocked
- Priority: P1
- Origin: confirmed
- Depends on: T-025
- Blocked: out of scope for v1.0.0. The web app was removed and only the Chrome extension ships (DECISIONS.md).
- Files: docs/phase-2.md
- Acceptance: scheduled job detects applications applied 8+ days ago with no response, surfaces nudges in dashboard and side panel, and provides a one-click drafted follow-up email (never auto-sent).

### T-027: Phase 2 Milestone 4 — Resume-to-JD tailoring suggestions (LLM)
- Status: blocked
- Priority: P2
- Origin: confirmed
- Depends on: T-024
- Blocked: out of scope for v1.0.0. The web app was removed and only the Chrome extension ships (DECISIONS.md).
- Files: docs/phase-2.md
- Acceptance: explicit opt-in disclosure UI, server-side LLM call suggesting 2-3 reworded bullets using JD keywords, and user review/accept flow before updating stored resume.

### T-028: Phase 2 Milestone 5 — Workday, iCIMS, and SAP SuccessFactors adapters
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: src/adapters/sites.js, extension/manifest.json
- Acceptance: separate scraping/filling adapters for Workday, iCIMS, and SAP SuccessFactors matching existing Greenhouse/Lever pattern, never clicking Submit.

### T-029: Phase 2 Milestone 6 — Interview prep, offer comparison, rejection patterns, goals, multi-resume, .ics
- Status: blocked
- Priority: P2
- Origin: confirmed
- Depends on: T-025
- Blocked: out of scope for v1.0.0. The web app was removed and only the Chrome extension ships (DECISIONS.md).
- Files: docs/phase-2.md
- Acceptance: auto-generated interview prep + .ics export on Interview status, rejection pattern detection by score band, side-by-side offer comparison, daily/weekly goals & streaks, and multi-resume profile scoring.

### T-030: Phase 2 Milestone 7 — Billing and subscription tier
- Status: blocked
- Priority: P3
- Origin: confirmed
- Depends on: T-027, T-029
- Blocked: out of scope for v1.0.0. The web app was removed and only the Chrome extension ships (DECISIONS.md).
- Files: docs/phase-2.md
- Acceptance: paid tier gating Tier 2/3 features per DECISIONS.md, account deletion wiping all server-side data within stated window, and privacy disclosures live.

### T-031: Refactor oversized panel and content modules
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: src/panel/panel.js (850 lines), src/panel/render.js, src/panel/panel-template.js, src/content/dom-fill.js
- Acceptance: panel.js is split by responsibility (state, event wiring, scan, autofill, tracker) with no behaviour change, `npm test` passes 76/76, `npm run build` succeeds, and the stub-page check in T-009 still passes.

### T-032: Choose a better extension-to-app linking design
- Status: blocked
- Priority: P1
- Origin: confirmed
- Depends on: T-024
- Blocked: out of scope for v1.0.0. There is no web app to link to (DECISIONS.md).
- Files: docs/phase-2.md, .project-memory/DECISIONS.md, extension/link.html, src/link/link.js
- Acceptance: the current flow (web app issues a code, the user pastes it into the extension) is compared with at least one alternative in docs/phase-2.md, the chosen design is recorded in DECISIONS.md, and the user approves it before implementation.

### T-033: Link extension and web app with no extra steps
- Status: blocked
- Priority: P1
- Origin: confirmed
- Depends on: T-032
- Blocked: out of scope for v1.0.0. There is no web app to link to (DECISIONS.md).
- Files: src/link/link.js, src/background/sync-client.js, src/background/service-worker.js, web/src/app/
- Acceptance: a signed-in user clicks one button on the web app and the extension is linked and synced with no code pasting and no visit to Options. The manual code form appears only when the automatic link fails, and the flow is checked in Chrome with `dist/` loaded.

### T-034: Reduce response time for scan, score, and autofill
- Status: todo
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/panel/panel.js, src/content/dom-fill.js, src/background/service-worker.js, src/background/gemini-client.js
- Acceptance: baseline and after timings for SCAN to score shown, and AUTOFILL click to fill complete, are recorded in PROGRESS.md on one stub page and one live job. Each timing improves on its baseline, and `npm test` passes.

### T-035: Improve panel, options, and link page UI and UX
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: T-009
- Files: src/panel/panel-template.js, src/panel/render.js, extension/styles.css, src/options/
- Acceptance: a UX review of the panel and Options page is recorded in PROGRESS.md, the top issues are fixed, and the T-009 stub-page check passes at 300 px panel width.
