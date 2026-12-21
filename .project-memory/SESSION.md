# Session

Latest session handoff. The summary is set with `devkit-ai memory update --summary "..."`.

## Summary

<!-- devkit:begin session-summary -->
Fixed Apply-tab reset by preserving explicit tab selection across refresh; live Dell scan now returns only Email Address and excludes honeypots/terms; added direct /apply/ panel auto-open fallback; 132 tests pass and dist rebuild succeeds
<!-- devkit:end session-summary -->

## Changed files

<!-- devkit:begin changed-files -->
- `extension/options.html`
- `src/adapters/application-form.js`
- `src/adapters/listings.js`
- `src/adapters/sites.js`
- `src/background/gemini-client.js`
- `src/background/service-worker.js`
- `src/content/dom-fill.js`
- `src/content/field-dom.js`
- `src/content/index.js`
- `src/content/learn.js`
- `src/core/draft.js`
- `src/core/field-rules.js`
- `src/core/matching.js`
- `src/core/options.js`
- `src/core/skill-gap.js`
- `src/options/options.js`
- `src/panel/panel-template.js`
- `src/panel/panel.js`
- `src/panel/render.js`
- `src/shared/learned-store.js`
- `test/application-form.test.js`
- `test/field-rules.test.js`
- `test/learned-store.test.js`
- `test/options.test.js`
- `.github/`
- `brag-output-2026-12-21-124857/`
- `src/content/autofill-interaction.js`
- `src/content/form-scanner.js`
- `src/core/autofill-ai.js`
- `src/core/autofill-rag.js`
- `src/core/autofill-report.js`
- `test/autofill-ai.test.js`
- `test/autofill-interaction.test.js`
- `test/autofill-pagination.test.js`
- `test/autofill-rag.test.js`
- `test/autofill-report.test.js`
<!-- devkit:end changed-files -->

## Current work

- Uncommitted: Glassdoor adapter and JSON-LD yield (T-036), application-form auto-detect and content-script rewiring (T-037), generic outreach drafts and batched bulk email (T-038), intent routing and memory drag-and-drop (T-039), and the README and manifest updates.
- New test: `test/application-form.test.js`. `npm test` passes 101/101 and `npm run build` succeeds.
- Headless Chrome fixture checks (in `/tmp`, not in the repo): a Glassdoor-style posting with JSON-LD is scored as a job, a newsletter form is not flagged, and a job application form is flagged.
- Still open: a live check of Glassdoor, a real application form, and a Gmail send. Then commit, push, and the manual v1.0.1 GitHub Release (T-013 is still the next live check).
