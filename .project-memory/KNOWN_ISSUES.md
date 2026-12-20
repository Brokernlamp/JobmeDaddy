# Known issues

Bugs and limitations that are not fixed yet. Remove an entry once it is resolved.

Naukri chat drawer selectors are unverified. The live markup has not been checked, and the auto-send behaviour is unknown. Chat boxes are typed into only and never sent (T-015).

Live browser checks are pending: loading `dist/` in Chrome, Greenhouse and Lever selectors and autofill, the Options page layout, and the toolbar icon on non-job pages (T-013, T-014). The Options busy label is also unchecked.

Indeed and Naukri selectors are fragile. Page markup changes can break them.

Indeed search cards are not scored because they contain no skill text. Scoring them would need one fetch per job (T-022).

Naukri generic chips can lower scores. This is an open decision (T-017).

Scores are estimates built from card text, so they can be wrong.

Seniority keyword matching misses unusual job titles.

Resume parsing accuracy on varied resumes is unverified. Multi-column PDFs may merge columns (T-018).

Cross-frame writes to `learnedFields` can race, because each frame runs its own write queue (T-019).

React-select comboboxes are not learned, and committing a value on option click is unverified.

Workday is not supported (T-028).

Privacy: typed answers on Naukri and Indeed can be saved as unconfirmed learned fields.

Naukri hide-applied and scroll-loaded cards are covered only by unit tests (T-016).

The v1.0.1 release zip shows no match score and a blank Match tab. The fix is in `30a033b` but not in the zip. The blank Match tab was not reproduced on the Greenhouse fixture.

Glassdoor selectors are unverified. Auto-open on Glassdoor needs a non-generic adapter result, so it stays off if those selectors miss (T-036).

Form auto-detect runs on every https page and needs `https://*/*` content-script matches. Chrome shows an "all websites" warning at install. Detection is a heuristic and may open on a non-job form or miss an unusual one (T-037).

Bulk email puts up to 50 addresses in one To field, so recipients can see each other. Gmail's DOM is needed for the resume attachment, and the flow is untested end to end (T-038).
