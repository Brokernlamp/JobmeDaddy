# Decisions

Record significant decisions here, newest first. Each entry should say what was decided, why, and what it affects.

### AI provider failures are reported without blocking deterministic autofill
- Decided: classify common Gemini key, permission, quota, network, timeout, server, and empty-response errors into short recovery guidance, show a report-level alert, and leave unanswered fields for review while other fills continue.
- Why: raw provider errors are difficult to act on, but hiding failures makes users think autofill completed when AI could not help.
- Affects: `src/background/gemini-client.js`, `src/content/dom-fill.js`, `src/core/autofill-report.js`, `src/panel/render.js`.

### Dropdown options stay bounded and prefer candidate-supported choices
- Decided: inspect the full available option list locally, rank options against relevant candidate evidence, and pass at most 40 choices to the AI. If no relevant evidence matches, preserve the original option order; do not infer an answer from the shortlist alone. Custom-option discovery also crosses open shadow roots, and commitment checks poll for a bounded 1.2 seconds.
- Why: fixed early-list truncation can hide valid country or education choices, while unbounded prompts increase latency and API cost. Shadow-hosted portals and delayed UI commits need explicit support without claiming success before the value is rendered.
- Affects: `src/core/autofill-ai.js`, `src/content/dom-fill.js`, `src/content/autofill-interaction.js`, `src/content/form-scanner.js`.

### Read transient dropdown choices before AI reasoning
- Decided: when an unresolved custom dropdown has no visible choices, open it briefly, capture visible option text locally, close only if JobMeDaddy opened it, and include the captured choices in the bounded AI context. Reopen the dropdown for the eventual selection and verify the committed value.
- Why: some application portals close menus quickly and may render options as plain buttons; waiting for AI before reading the choices loses the information needed to answer safely.
- Affects: `src/content/autofill-interaction.js`, `src/content/dom-fill.js`, `src/core/autofill-rag.js`.

### Visible option text determines whether a native option is a placeholder
- Decided: a native option with an empty HTML `value` is still a valid selection when it has meaningful visible text. Selection and verification use its actual option index when needed; blank and placeholder text remain excluded.
- Why: some application forms use empty values for real preselected or selectable options, so treating value emptiness alone as a placeholder falsely marks valid answers incomplete.
- Affects: `src/core/options.js`, `src/content/field-dom.js`, `src/content/autofill-interaction.js`, `src/content/dom-fill.js`.

### The initial Apply checklist reflects existing form state
- Decided: prefilled controls and chat answers appear complete before autofill starts; unanswered fields the engine deliberately excludes appear as skipped with a reason; other fields remain pending. Pending rows animate only while autofill is running.
- Why: the Apply tab should report the real current form state, and an idle spinner falsely implies work is happening.
- Affects: `src/content/field-dom.js`, `src/content/dom-fill.js`, `src/panel/panel.js`, `src/panel/render.js`.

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
- Decided: radio and checkbox groups remain conservative. Sensitive groups are skipped, and groups without a confirmed saved answer are reported for review. A confirmed exact answer may select a matching radio or checkbox (`src/content/dom-fill.js`). Chat-style inputs are typed into but never sent or file-attached.
- Affects: `src/content/dom-fill.js`, `src/content/field-dom.js:5`, `src/core/learned.js`.

### Intelligent autofill uses verified DOM interaction
- Decided: the existing Autofill button keeps the same UX, but content scripts now scan native and custom controls, use framework-compatible native setters and events, click real dropdown options, verify values, observe dynamic fields for a bounded period, and report SUCCESS, FAILED, SKIPPED or NEEDS_REVIEW (`src/content/dom-fill.js`, `src/content/autofill-interaction.js`, `src/content/form-scanner.js`, `src/core/autofill-report.js`).
- Why: the old engine set text and selected native options but did not verify custom controls or cover repeated and dynamic sections.
- Affects: `src/content/dom-fill.js`, `src/content/autofill-interaction.js`, `src/content/form-scanner.js`, `src/core/autofill-report.js`, `src/panel/render.js`, `src/background/service-worker.js`.

### The Apply tab shows a verified autofill checklist
- Decided: the existing Apply tab now shows detected form components, a live buffer spinner during fill, a completion percentage, and final SUCCESS, FAILED, SKIPPED or NEEDS_REVIEW states. The Gemini BYOK fallback is used only after deterministic matching fails and only for non-sensitive fields. The panel never submits the application.
- Affects: `src/core/autofill-ai.js`, `src/core/autofill-report.js`, `src/content/dom-fill.js`, `src/panel/panel-template.js`, `src/panel/panel.js`, `src/panel/render.js`.

### Public JobRight workflow: review-first, no silent submission
- Decided: public JobRight material shows an autofill workflow with a completion checklist and manual review, and the no-submission boundary is consistent with JobMeDaddy. The exact custom-dropdown implementation and private account behavior are not copied or assumed.
- Why: public pages document review and manual submission, but do not establish every live control interaction.
- Affects: T-041 to T-043 continue to use real DOM verification and keep Submit entirely under the user's control.

### Low-cost autofill RAG uses local retrieval plus Gemini Flash
- Decided: unresolved non-sensitive fields use a dependency-free BM25-style local retriever over resume, job, confirmed learned answers and nearby DOM context. Gemini receives only a value-redacted field snapshot and evidence relevant to that question, never full page HTML or a sensitive field. Chrome's local model is tried first; the Gemini batch output limit scales up to 1024 tokens. Answers are cached for 90 days only after the page verifies them, with cache keys tied to profile and job context.
- Why: this keeps API cost low, avoids embeddings and vector databases, and preserves local-first privacy.
- Affects: `src/core/autofill-rag.js`, `src/core/autofill-ai.js`, `src/content/dom-fill.js`, `src/content/field-dom.js`, `src/background/gemini-client.js`.

### Generic HTTPS host access supports unfamiliar application sites
- Decided: request `https://*/*` host access so the existing content script and background injection can scan and fill application forms on unlisted ATS domains. Chrome will display its all-websites access warning; page data remains local unless optional AI is used for unresolved, non-sensitive fields.
- Why: `scripting.executeScript` fails with a host-permission error on unlisted career sites such as Dell.
- Affects: `extension/manifest.json`, `README.md`.

### Learned fields are written through the background
- Decided: content-script and iframe learned-answer mutations route to the service worker, which owns one read-modify-write queue. This prevents cross-frame stale writes and avoids direct storage assumptions in third-party iframes.
- Affects: `src/shared/learned-store.js`, `src/background/service-worker.js`.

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

### Gemini is optional BYOK for autofill and outreach
- Decided: the user's own Gemini key is stored in `chrome.storage.local` and is used for cold-email and LinkedIn query generation, plus unresolved non-sensitive autofill questions. Without a key, autofill leaves unresolved fields for review and outreach uses a built-in template (`src/background/gemini-client.js`, `src/options/options.js:236`).
- Why: optional BYOK supports AI autofill without making users supply the entire page or candidate profile to a service by default.
- Affects: `src/background/gemini-client.js`, `src/options/options.js`, `extension/manifest.json`.

### Outreach opens Gmail drafts and never sends
- Decided: outreach opens a Gmail compose window with the draft and resume attached. The user presses Send (`src/background/service-worker.js:107`, `src/core/outreach.js`).
- Affects: `src/background/service-worker.js`, `src/core/outreach.js`.
