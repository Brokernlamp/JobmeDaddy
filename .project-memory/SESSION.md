# Session

Latest session handoff. The summary is set with `devkit-ai memory update --summary "..."`.

## Summary

<!-- devkit:begin session-summary -->
Fixed duplicate Glassdoor badge bars by keeping only outermost listing card nodes; 107 tests pass and release zip v1.0.2 is rebuilt.
<!-- devkit:end session-summary -->

## Changed files

<!-- devkit:begin changed-files -->
- `extension/manifest.json`
- `src/adapters/generic.js`
- `src/adapters/index.js`
- `src/adapters/listings.js`
- `src/adapters/sites.js`
- `src/content/index.js`
- `src/core/job-text.js`
- `src/core/matching.js`
- `test/application-form.test.js`
- `test/generic.test.js`
- `test/job-text.test.js`
- `test/listing-rank.test.js`
- `.github/`
- `brag-output-2026-12-21-124857/`
<!-- devkit:end changed-files -->

## Current work

- Uncommitted: Glassdoor adapter and JSON-LD yield (T-036), application-form auto-detect and content-script rewiring (T-037), generic outreach drafts and batched bulk email (T-038), intent routing and memory drag-and-drop (T-039), and the README and manifest updates.
- New test: `test/application-form.test.js`. `npm test` passes 101/101 and `npm run build` succeeds.
- Headless Chrome fixture checks (in `/tmp`, not in the repo): a Glassdoor-style posting with JSON-LD is scored as a job, a newsletter form is not flagged, and a job application form is flagged.
- Still open: a live check of Glassdoor, a real application form, and a Gmail send. Then commit, push, and the manual v1.0.1 GitHub Release (T-013 is still the next live check).
