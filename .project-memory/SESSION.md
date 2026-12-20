# Session

Latest session handoff. The summary is set with `devkit-ai memory update --summary "..."`.

## Summary

<!-- devkit:begin session-summary -->
Released v1.0.2 zip with score-style fix; live checks still pending
<!-- devkit:end session-summary -->

## Changed files

<!-- devkit:begin changed-files -->
No uncommitted changes outside DevKit files.
<!-- devkit:end changed-files -->

## Current work

- Uncommitted: Glassdoor adapter and JSON-LD yield (T-036), application-form auto-detect and content-script rewiring (T-037), generic outreach drafts and batched bulk email (T-038), intent routing and memory drag-and-drop (T-039), and the README and manifest updates.
- New test: `test/application-form.test.js`. `npm test` passes 101/101 and `npm run build` succeeds.
- Headless Chrome fixture checks (in `/tmp`, not in the repo): a Glassdoor-style posting with JSON-LD is scored as a job, a newsletter form is not flagged, and a job application form is flagged.
- Still open: a live check of Glassdoor, a real application form, and a Gmail send. Then commit, push, and the manual v1.0.1 GitHub Release (T-013 is still the next live check).
