# Known issues

Bugs and limitations that are not fixed yet. Remove an entry once it is resolved.

Naukri chat drawer selectors are unverified. The live markup has not been checked, and the auto-send behaviour is unknown (`PROGRESS.md`, Not yet verified). Chat boxes are typed into only and never sent.

Live browser checks are pending: loading `dist/` in Chrome, Greenhouse and Lever selectors and autofill, the Options page layout, and the toolbar icon on non-job pages (`PROGRESS.md`, Not yet verified). The Options busy label is also unchecked.

Indeed and Naukri selectors are fragile. The Indeed `/viewjob` selectors went stale once and were fixed in session 5 (`PROGRESS.md` Log).

Indeed search cards are not scored because they contain no skill text (`PROGRESS.md` Phases v2).

Naukri generic chips can lower scores. This is an open decision (`PROGRESS.md`, Open decisions).

Scores are estimates built from card text, so they can be wrong.

Seniority keyword matching misses unusual job titles.

Resume parsing accuracy on varied resumes is unverified. Multi-column PDFs may merge columns (`PROGRESS.md`, Not yet verified).

Cross-frame writes to `learnedFields` can race, because each frame runs its own write queue.

React-select comboboxes are not learned, and committing a value on option click is unverified (`PROGRESS.md`, Not yet verified).

Workday is not supported.

Privacy: typed answers on Naukri and Indeed can be saved as unconfirmed learned fields.

Naukri hide-applied and scroll-loaded cards are covered only by unit tests (`PROGRESS.md`, Tests).
