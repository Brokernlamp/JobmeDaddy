# Session

Latest session handoff. The summary is set with `devkit-ai memory update --summary "..."`.

## Summary

<!-- devkit:begin session-summary -->
Glassdoor scoring, form auto-detect, outreach and memory drag-and-drop implemented; tests 101/101; live checks pending
<!-- devkit:end session-summary -->

## Changed files

<!-- devkit:begin changed-files -->
- `README.md`
- `extension/manifest.json`
- `src/adapters/index.js`
- `src/adapters/listings.js`
- `src/adapters/sites.js`
- `src/background/gemini-client.js`
- `src/background/service-worker.js`
- `src/content/dom-fill.js`
- `src/content/index.js`
- `src/content/outreach-watch.js`
- `src/core/field-rules.js`
- `src/core/gemini.js`
- `src/core/learned.js`
- `src/core/outreach.js`
- `src/panel/panel-template.js`
- `src/panel/panel.js`
- `src/panel/render.js`
- `test/field-rules.test.js`
- `test/gemini.test.js`
- `test/learned.test.js`
- `test/outreach.test.js`
- `src/adapters/application-form.js`
- `src/content/memory-drop.js`
- `src/core/intent.js`
- `test/application-form.test.js`
<!-- devkit:end changed-files -->

## Current work

- Uncommitted: Glassdoor adapter and JSON-LD yield (T-036), application-form auto-detect and content-script rewiring (T-037), generic outreach drafts and batched bulk email (T-038), intent routing and memory drag-and-drop (T-039), and the README and manifest updates.
- New test: `test/application-form.test.js`. `npm test` passes 101/101 and `npm run build` succeeds.
- Headless Chrome fixture checks (in `/tmp`, not in the repo): a Glassdoor-style posting with JSON-LD is scored as a job, a newsletter form is not flagged, and a job application form is flagged.
- Still open: a live check of Glassdoor, a real application form, and a Gmail send. Then commit, push, and the manual v1.0.1 GitHub Release (T-013 is still the next live check).
