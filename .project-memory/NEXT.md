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

### T-001: Build the extension scaffold, parser, scrapers, matching, autofill, and UI
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: package.json, build.mjs, extension/manifest.json, src/core/, src/adapters/sites.js, src/content/, src/options/
- Acceptance: `npm run build` succeeds and `npm test` passes.

### T-002: Side panel with auto-show on job hosts
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: extension/manifest.json, src/content/index.js, src/panel/panel.js
- Acceptance: the panel slides in on listed job hosts, the toolbar icon toggles it elsewhere, and shadow DOM isolates host CSS (checked on a local page).

### T-003: Learned-field capture and review section
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-002
- Files: src/core/learned.js, src/shared/learned-store.js, src/content/learn.js, src/panel/
- Acceptance: a trusted edit stores one unconfirmed entry, sensitive fields are not stored, confirmed entries fill matching fields, and confirm, edit, and delete persist (checked on a local stub page).

### T-004: Matching refinement for seniority and adjacent skills
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-001
- Files: src/core/matching.js, test/matching.test.js
- Acceptance: seniority feeds the experience score, adjacent skills earn 75% credit and are listed as transferable, and the matching tests pass.

### T-005: JSON-LD salary and re-scan on URL change
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-001
- Files: src/adapters/sites.js, src/content/index.js
- Acceptance: salary is read from JSON-LD `baseSalary`, empty title, company, and salary fall back to JSON-LD, and the panel re-scans on URL change in the top frame.

### T-006: Autofill for varied form controls
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: src/content/dom-fill.js, src/content/field-dom.js, src/core/field-rules.js
- Acceptance: native inputs, selects, comboboxes, and plain-text labels fill on a stub page; pay, work-authorization, and veteran questions are skipped; submit is not clicked.

### T-007: Naukri and Indeed adapters and listing ranker
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-001
- Files: src/adapters/sites.js, src/content/, test/listing-rank.test.js
- Acceptance: "Sort by match" reorders cards and "Show original order" restores them, unscored cards stay unscored, and a live Naukri search and Naukri detail page were read.

### T-008: UI polish and scoring fix
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-002
- Files: src/panel/, src/options/, src/core/matching.js, src/adapters/sites.js
- Acceptance: a page with no skill list no longer scores 100 (max is about 70), the Indeed `/viewjob` adapter reads the live page, and Escape closes the panel when focus is inside it.

### T-009: Panel layout and usability
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-002
- Files: src/panel/panel-template.js, src/panel/panel.js, src/panel/render.js
- Acceptance: the header and Autofill footer stay visible, the apply card appears only after a tracker or fill report, and the stub-page check passes at 300 px panel width.

### T-010: Application tracker and selection rate
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-002
- Files: src/core/selection.js, src/shared/applications-store.js, test/selection.test.js
- Acceptance: "Mark as applied" saves the job, status changes persist, the rate counts Interview and Offer over decided applications, and per-band rates show after 3 decided apps.

### T-011: Naukri filter and skill gaps
- Status: done
- Priority: P2
- Origin: confirmed
- Depends on: T-007, T-010
- Files: src/core/listing-filter.js, src/core/skill-gap.js, test/listing-filter.test.js, test/skill-gap.test.js
- Acceptance: the 40, 60, and 80 score filter hides and restores cards, "Hide jobs I applied to" uses the tracker, and "Add to my skills" updates only the profile.

### T-012: Naukri chatbot drawer handling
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
- Acceptance: SCAN and AUTOFILL work on one live Greenhouse job and one live Lever job, submit is not clicked, and any selector fixes are recorded in KNOWN_ISSUES.md.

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

### T-017: Decide the open product questions
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: .project-memory/DECISIONS.md, .project-memory/KNOWN_ISSUES.md
- Acceptance: the user answers each open question and each answer is recorded in DECISIONS.md. Questions: the real target site list (Greenhouse and Lever, then generic, is assumed); whether generic Naukri chips such as "Maintenance" count fully or less; whether a strict no-skills scoring option is wanted; the selection-rate definition (interview or offer counts as selected); the 40, 60, and 80 filter cut-offs; whether Naukri chat answers should be auto-sent and learned; whether radio, checkbox, and sensitive questions should ever be filled; whether combobox answers should be learned; and whether sorting third-party job pages is acceptable under their terms.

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

### T-020: Final live verification of the v1.0.0 extension
- Status: todo
- Priority: P1
- Origin: confirmed
- Depends on: T-013, T-014
- Files: extension/manifest.json, src/content/index.js
- Acceptance: the live checks in T-013 and T-014 pass, and the results are recorded in KNOWN_ISSUES.md (anything that still fails is listed there).

### T-028: Add Workday adapter for autofill
- Status: todo
- Priority: P3
- Origin: confirmed
- Depends on: T-006
- Files: src/adapters/sites.js, extension/manifest.json, src/content/dom-fill.js
- Acceptance: Workday is scanned and autofilled, including its button-based dropdowns, on a live Workday job, submit is not clicked, and `npm test` passes. Deferred in the v1 decisions (see KNOWN_ISSUES.md).

### T-021: Add jsdom tests for DOM autofill
- Status: todo
- Priority: P3
- Origin: optional
- Depends on: none
- Files: src/content/dom-fill.js, test/
- Acceptance: the user approves adding jsdom as a dev dependency, and the autofill logic is covered by tests.

### T-022: Decide on scoring Indeed search cards and building a saved-jobs tracker
- Status: todo
- Priority: P3
- Origin: optional
- Depends on: T-017
- Files: src/adapters/sites.js, .project-memory/DECISIONS.md
- Acceptance: the user decides whether to score Indeed search cards (one fetch per job) and whether to build a saved-jobs tracker, and the decision is recorded in DECISIONS.md.

### T-031: Refactor oversized panel and content modules
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: none
- Files: src/panel/panel.js (815 lines), src/panel/render.js (438 lines), src/panel/panel-template.js, src/content/dom-fill.js (273 lines)
- Acceptance: panel.js is split by responsibility (state, event wiring, scan, autofill, tracker) with no behaviour change, `npm test` passes, `npm run build` succeeds, and the stub-page check in T-009 still passes.

### T-034: Reduce response time for scan, score, and autofill
- Status: todo
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/panel/panel.js, src/content/dom-fill.js, src/background/service-worker.js, src/background/gemini-client.js
- Acceptance: scan-to-score and autofill-click-to-fill-complete are timed before and after the change on one stub page and one live job. Each timing improves on its baseline, and `npm test` passes.

### T-035: Improve panel and Options page UI and UX
- Status: todo
- Priority: P2
- Origin: confirmed
- Depends on: T-009
- Files: src/panel/panel-template.js, src/panel/render.js, extension/styles.css, src/options/
- Acceptance: a UX review of the panel and Options page is done, the top issues are fixed, and the T-009 stub-page check passes at 300 px panel width.

### T-036: Show match scores on Glassdoor job postings
- Status: in-progress
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/adapters/sites.js, src/adapters/index.js, src/adapters/listings.js, src/adapters/generic.js
- Acceptance: a Glassdoor single posting shows a score in the panel, not a listing view. Verified on a headless fixture with JSON-LD and similar-job cards (done). Still needed: one live Glassdoor posting, and the Glassdoor selectors confirmed.

### T-037: Auto-detect job application forms on any site
- Status: in-progress
- Priority: P1
- Origin: confirmed
- Depends on: T-036
- Files: src/adapters/application-form.js, src/content/index.js, extension/manifest.json, test/application-form.test.js
- Acceptance: `looksLikeApplicationPage` is true on a job application form on an unlisted site and false on a newsletter form, and the panel opens on the first. Unit tests and the headless detector check pass (done). Still needed: the panel opening on one real application form, and a live check on a non-job form.

### T-038: Outreach with generic introductions and batched bulk email
- Status: in-progress
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/core/outreach.js, src/content/outreach-watch.js, src/panel/panel.js, src/background/service-worker.js, test/outreach.test.js
- Acceptance: the Gmail draft has no search or page title in its subject or body, and bulk email opens one Gmail tab per batch of 50. Unit tests pass (done). Still needed: one live Gmail send with the resume attached.

### T-039: Smarter autofill and drag-and-drop memory
- Status: in-progress
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/core/intent.js, src/core/learned.js, src/core/field-rules.js, src/content/dom-fill.js, src/content/memory-drop.js, src/panel/render.js
- Acceptance: a "Tell me about yourself" field fills from a confirmed "Introduction" answer, and a saved answer can be dropped into a field. Unit tests pass (done). Still needed: a live check on a real form.

### T-040: Restore match score styles in the panel
- Status: done
- Priority: P0
- Origin: confirmed
- Depends on: none
- Files: src/panel/panel-template.js
- Acceptance: match scores and the Match tab render again. Confirmed by comparing the panel CSS with commit 62215f0 (done in `30a033b`). The v1.0.1 zip does not include this fix.

### T-041: Build the intelligent autofill engine
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: none
- Files: src/core/field-rules.js, src/core/options.js, src/core/autofill-report.js, src/content/form-scanner.js, src/content/autofill-interaction.js, src/content/dom-fill.js, src/content/index.js, src/panel/render.js, src/background/service-worker.js, test/
- Acceptance: the existing Autofill button fills native and custom controls through real DOM interaction, framework-compatible text entry is verified, confirmed answers handle radio/checkbox choices, multi-select and date controls are covered, dynamic fields are rescanned once, repeated profile records are mapped safely, unsupported fields become NEEDS_REVIEW, no control is submitted, 109+ tests pass, and the extension builds.

### T-042: Add the Apply-tab autofill checklist
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-041
- Files: src/core/autofill-ai.js, src/core/autofill-report.js, src/background/gemini-client.js, src/background/service-worker.js, src/content/dom-fill.js, src/content/index.js, src/panel/panel-template.js, src/panel/panel.js, src/panel/render.js, test/autofill-ai.test.js, test/autofill-report.test.js
- Acceptance: the Apply tab shows one todo item per detected application field, pending items show a buffer animation, completed items show success, failed/unsupported items show a clear status, the completion rate updates after verification, Gemini BYOK is used only for ambiguous non-sensitive fields, no answer is submitted, 119+ tests pass, and the extension builds.

### T-043: Fix Apply-tab undefined report crashes and expose Gemini API key setup
- Status: done
- Priority: P0
- Origin: confirmed
- Depends on: T-042
- Files: src/panel/panel.js, src/panel/panel-template.js, src/panel/render.js, src/options/options.js, extension/options.html, src/core/field-rules.js, src/core/matching.js, src/core/skill-gap.js, src/core/draft.js, test/
- Acceptance: the Apply tab opens without an undefined `length` error, partial/legacy profiles do not crash profile and report rendering, the Gemini API-key state and Set/Change API key button are visible in the Apply tab, the Options page explains both autofill and outreach AI usage, 120+ tests pass, and the extension builds.

### T-044: Add low-cost local RAG for autofill answers
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-041, T-043
- Files: src/core/autofill-ai.js, src/core/autofill-rag.js, src/content/field-dom.js, src/content/form-scanner.js, src/content/dom-fill.js, src/background/gemini-client.js, test/autofill-rag.test.js, test/autofill-ai.test.js
- Acceptance: a BM25-style local retriever selects only the most relevant resume, job, learned-answer and nearby DOM chunks for one ambiguous field, the Gemini prompt stays bounded, learned answers and native option lists are considered, sensitive fields remain blocked, one AI call is used per unresolved field with a low output limit, 120+ tests pass, and the extension builds.

### T-045: Fix Indeed learned-field saves in cross-frame application pages
- Status: in-progress
- Priority: P0
- Origin: confirmed
- Depends on: T-019
- Files: src/core/options.js, src/shared/learned-store.js, src/background/service-worker.js, test/options.test.js
- Acceptance: live null/placeholder custom options do not throw in matchOption, learned-field writes fall back to the background when Chrome storage is unavailable in an iframe, a real Indeed Smart Apply form is reloaded and field changes save, 120+ tests pass, and the extension builds.

### T-046: Advance paginated application forms safely
- Status: in-progress
- Priority: P0
- Origin: confirmed
- Depends on: T-041
- Files: src/content/dom-fill.js, src/content/form-scanner.js, src/core/autofill-report.js, src/panel/panel.js, test/
- Acceptance: the autofill engine detects Next, Continue, Save and Continue, Proceed and similar navigation buttons, fills new fields after each page transition, never clicks Submit/Apply/Finish, stops after 6 pages or when no new page/fields appear, and new fields update the Apply checklist and completion rate.

### T-047: Fix generic-site AI autofill access and verification
- Status: done
- Priority: P0
- Origin: confirmed
- Depends on: T-041
- Files: extension/manifest.json, src/content/dom-fill.js, src/content/field-dom.js, src/content/form-scanner.js, src/core/autofill-ai.js, src/core/autofill-rag.js, src/background/gemini-client.js, src/background/service-worker.js, test/
- Acceptance: unlisted HTTPS forms can be accessed with a clearly documented Chrome permission warning; AI receives only value-redacted field snapshots and relevant profile evidence; answers are reported successful and cached only after control verification; AI batches flush before pagination; tests cover prompt privacy, cache context, and returned-but-not-retained values.

### T-048: Make the initial Apply checklist reflect the form state
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-042
- Files: src/content/field-dom.js, src/content/dom-fill.js, src/panel/panel.js, src/panel/render.js, test/
- Acceptance: prefilled controls and answered chat boxes start as complete, restricted unanswered fields show as skipped with a reason, empty fields remain pending, and pending items only animate while autofill is running; tests cover initial field states.

### T-049: Recognize selected native options with empty values
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-048
- Files: src/core/options.js, src/content/field-dom.js, src/content/autofill-interaction.js, src/content/dom-fill.js, test/
- Acceptance: meaningful selected options remain visible to the checklist and `readValue` even when their HTML value is empty; native selection, AI option context, and placeholder handling use the same visible-text rule; regression tests cover selected values and placeholder options.

### T-050: Show actionable errors for AI autofill failures
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-047
- Files: README.md, src/background/gemini-client.js, src/content/dom-fill.js, src/core/autofill-report.js, src/panel/panel.js, src/panel/render.js, test/
- Acceptance: invalid keys, quota/rate limits, network errors, timeouts, service failures, and empty responses produce actionable messages; the Apply report presents AI errors accessibly; other deterministic autofill continues and unresolved fields remain reviewable.

### T-051: Improve dropdown option discovery and verification
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-047, T-049
- Files: src/content/form-scanner.js, src/content/autofill-interaction.js, src/content/dom-fill.js, src/core/autofill-ai.js, test/autofill-ai.test.js, test/autofill-interaction.test.js
- Acceptance: long option lists include candidate-evidence-matched choices within a bounded AI prompt; custom dropdown options inside open shadow roots are found; delayed selections are verified with a bounded wait; plain buttons are not treated as dropdowns; focused tests, the full suite, and the extension build pass.

### T-052: Capture transient custom dropdown options for AI
- Status: done
- Priority: P1
- Origin: confirmed
- Depends on: T-051
- Files: src/content/autofill-interaction.js, src/content/form-scanner.js, src/content/dom-fill.js, src/core/autofill-rag.js, test/autofill-interaction.test.js, test/autofill-ai.test.js, README.md
- Acceptance: unresolved custom dropdowns are briefly opened only when needed, their visible options are captured before an auto-closing popup disappears, captured choices are included in the bounded AI context, and later selection reopens and verifies the chosen option. Focused tests, full tests and build pass.
