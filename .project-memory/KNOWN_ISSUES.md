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

React-select and other custom dropdowns use generic ARIA/DOM patterns; live portal markup is not yet verified. Committing a value depends on the portal rendering an accepted displayed value or a selected ARIA state.

The custom dropdown option capture and selection flow is covered by unit tests, but the reported transient Indeed Responsibilities dropdown still needs live verification. The shared Indeed Apply tab currently reports `ERR_INTERNET_DISCONNECTED`.

The intelligent autofill engine has unit coverage but needs live Chrome fixture checks for Workday-style custom dropdowns, React/Angular controlled inputs, radio/checkbox answers, multi-select fields, date pickers, dynamic forms and repeated sections (T-041).

The Apply-tab checklist and Gemini fallback need live Chrome verification on one real application form. Spinner timing, completion-rate updates, and custom dropdown answers must be checked on a controlled fixture or live portal (T-042).

The Gemini key is available from the Apply tab and Options page, but live Gemini answer quality and custom-dropdown verification still require Chrome testing (T-043).

The Indeed Smart Apply iframe exposes no `chrome.storage.local` or `chrome.runtime` in the page context. JobMeDaddy's content-script learned-field fallback routes writes to the background when storage is missing; a real user edit and reload still need Chrome verification (T-045).

Learned-field writes now route through the MV3 background queue, but real simultaneous top-frame and Smart Apply iframe writes still need one live reload check (T-045).

Multi-page Oracle/Dell forms are detected by Next/Continue/Save-and-Continue patterns, but live section navigation and Submit exclusion still need a real apply-form check (T-046).

The local BM25-style RAG is unit-tested but live answer quality, retrieval relevance and API cost still need one real application-form check (T-044).

Workday is not supported (T-028).

Privacy: typed answers on Naukri and Indeed can be saved as unconfirmed learned fields.

Naukri hide-applied and scroll-loaded cards are covered only by unit tests (T-016).

The v1.0.1 release zip shows no match score and a blank Match tab. The fix is in `30a033b` but not in the zip. The blank Match tab was not reproduced on the Greenhouse fixture.

Glassdoor selectors are unverified. Auto-open on Glassdoor needs a non-generic adapter result, so it stays off if those selectors miss (T-036).

Form auto-detect and generic application autofill run on HTTPS pages. `scripting.executeScript` needs `https://*/*` host access, so Chrome shows an "all websites" warning at install. Detection is a heuristic and may open on a non-job form or miss an unusual one (T-037, T-047). Generic host permission and the AI field workflow still need live Chrome verification.

Bulk email puts up to 50 addresses in one To field, so recipients can see each other. Gmail's DOM is needed for the resume attachment, and the flow is untested end to end (T-038).

AI screen autofill is not verified in a real browser. Screenshot capture (`captureVisibleTab`), Gemini inline image support, and coordinate accuracy are untested. It cannot fill forms inside iframes, and forms longer than 6 scroll steps are only partly filled. Labels come from the model, so the report is the safety net.
