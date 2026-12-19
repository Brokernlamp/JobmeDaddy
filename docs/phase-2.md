# JobMedAddy Phase 2: Web App + Extension Integration

## Prompt / Brief

You are architecting Phase 2 of **JobMedAddy**, a job-hunting tool that currently exists as a standalone Chrome extension storing everything in `chrome.storage.local`. Phase 2 introduces a companion **web app** with user sign-up/sign-in, and turns the extension into a thin client synced to a backend. Design and (where asked) implement this system.

### Why Phase 2 exists

The extension alone cannot support:

- Cross-device sync (new laptop, phone browsing, multiple Chrome profiles)
- Features that need heavier compute (resume-JD rewriting via LLM, rejection-pattern analysis across months of data)
- Multi-resume profile management with meaningful history
- Interview prep generation and storage
- Anything resembling a paid subscription tier (billing needs a backend, not local storage)
- Data durability (a user clearing browser storage shouldn’t wipe 3 months of application history)

The extension’s existing strengths — local-first scraping, autofill, Naukri chatbot handling, sensitive-question skipping, never-click-submit — all stay **in the extension**. Nothing about DOM scraping or form-filling moves server-side. Only data storage, account identity, and compute-heavy/cross-session features move to the web app.

---

## 1. System Split

| Stays in the extension (client-side, DOM-dependent) | Moves to the web app (account-dependent, cross-session) |
| --- | --- |
| Scraping job postings (Greenhouse, Lever, Naukri, Indeed, generic) | User accounts (sign up / sign in / sessions) |
| Side panel UI, autofill, file attach | Resume storage + multiple resume profiles |
| Naukri chatbot typing interaction | Application history & status tracking (source of truth) |
| Skipping sensitive questions, never-submit | Match scoring history & selection-rate analytics over time |
| Learned-answer capture point (typed by user) | Learned answers (synced, so they follow the user across devices) |
| Local cache of resume/profile for offline autofill speed | Resume-to-JD tailoring suggestions (LLM calls) |
|  | Follow-up nudges / reminders engine |
|  | Interview prep generation |
|  | Rejection pattern detection across score bands |
|  | Offer comparison tool |
|  | CSV/Sheets export |
|  | Billing / subscription tier |
|  | Calendar (.ics) generation for interviews |

The extension keeps a **local cache** of the active resume and recent jobs for speed and offline resilience, but the web app’s database is the system of record. On conflict, last-write-wins with a visible “synced just now” / “offline, will sync” indicator in the side panel.

---

## 2. Authentication & Linking

- Web app: standard email/password + OAuth (Google at minimum, since most job seekers already have a Google account logged into Chrome).
- Extension linking flow:

1. User signs up/in on the web app.
2. Web app generates a short-lived linking code or deep-links into the extension (`chrome-extension://<id>/link?token=...`).
3. Extension exchanges the token for a long-lived refresh token, stored in `chrome.storage.local` (not sync storage, to avoid leaking across machines silently) or securely via the backend’s session mechanism.
4. All subsequent extension API calls use this token; token refresh happens silently.

- Sign-out from either surface should prompt “sign out everywhere?” vs “just this device.”
- No resume content should ever be required to pass through the extension’s install-time permissions in a way that’s visible to the job portal page — sync calls go directly from extension background/service worker to your API, not through page context.

---

## 3. Data Model (initial sketch)

```
User
 id, email, auth_provider, created_at, plan (free | pro)

ResumeProfile
 id, user_id, label ("Backend Eng", "EM track"), parsed_json, raw_file_ref, is_default, updated_at

Application
 id, user_id, resume_profile_id, job_title, company, source_portal,
 job_url, jd_raw_text, jd_scraped_at,
 match_score, score_breakdown_json,
 status (applied | interview | offer | rejected | no_response),
 applied_at, status_updated_at, follow_up_last_sent_at

LearnedAnswer
 id, user_id, question_text_normalized, answer_text, source (typed | corrected),
 confidence, last_used_at

InterviewPrep
 id, application_id, generated_questions_json, star_answer_drafts_json, created_at

Nudge
 id, user_id, application_id, type (follow_up | stale_interview_prep | reminder),
 scheduled_for, dismissed_at, acted_at
```

---

## 4. Feature Set for Phase 2 (prioritized)

**Tier 1 — ship first, core value of “why have a web app at all”**

1. Sign-up/sign-in, extension linking, cross-device sync of resumes + application history + learned answers.
2. Web dashboard mirroring the side panel’s tracked applications, with CSV export.
3. Follow-up nudges: surfaces “applied 8+ days ago, no response” with a one-click drafted follow-up email (user still sends it manually from their own email client — do not send on their behalf).

**Tier 2 — the “I’d pay for this” features**
4. Resume-to-JD tailoring: given a JD and the user’s resume profile, suggest 2-3 reworded bullet points using the JD’s exact keywords (LLM call, user reviews/accepts before anything touches their stored resume).
5. Workday / iCIMS / SAP SuccessFactors autofill support in the extension (separate scraping/filling adapters, same pattern as existing Greenhouse/Lever adapters). This is extension work, not web app work, but Phase 2 should track it as a parallel workstream since it’s the single highest-leverage addition.
6. Interview prep auto-generation triggered the moment an application’s status flips to “Interview.”

**Tier 3 — differentiation / retention**
7. Rejection pattern detection: cross-reference rejected applications within a score band to surface recurring missing keywords/skills.
8. Offer comparison view (side-by-side base/bonus/equity/benefits) once 2+ applications hit “Offer.”
9. Daily/weekly application goal + streak, shown in both the web dashboard and the side panel.
10. Multi-resume profile support with per-profile match scoring (extension asks “score against which profile?” when more than one exists).
11. Calendar (.ics) export when status flips to “Interview.”

---

## 5. Privacy & Trust (non-negotiable, given this handles resumes and job history)

- Resume files and parsed data are encrypted at rest.
- Clear, visible statement: “Your resume is never sent to a job portal’s server through us — autofill happens locally in your browser.” This is a real differentiator versus competitors and should be stated plainly, not buried in a privacy policy.
- Any LLM-powered feature (tailoring suggestions, interview prep) must disclose that the JD text and relevant resume snippets are sent to a model provider for that specific call, and let the user opt out of those specific features while keeping core sync.
- Account deletion must delete all server-side data, with a visible confirmation, within a stated time window.
- No selling or sharing of application data, ever — this is the kind of data (where someone’s job hunting, which companies rejected them) that is genuinely sensitive.

---

## 6. Suggested Stack (adjust to your team’s preference)

- Backend: Node/TypeScript or Python, REST or tRPC API, Postgres for relational data (users, applications, resumes metadata), object storage (S3-compatible) for raw resume files.
- Auth: standard session/JWT with refresh tokens; OAuth via a provider like Auth0/Clerk/Supabase Auth if you want to avoid building auth from scratch.
- Extension ↔ backend: background service worker holds the refresh token, makes authenticated fetches; never expose the token to content scripts injected into job portal pages.
- LLM calls: server-side only (never expose API keys to the extension or client-side web app code).
- Web dashboard: any modern framework (React/Next.js is a reasonable default given the extension is likely already JS-based).

---

## 7. Milestones

1. **Auth + sync skeleton**: sign-up/in, extension linking, resumes and application history sync one-way (extension → backend) then two-way.
2. **Web dashboard v1**: read-only mirror of application history + CSV export.
3. **Follow-up nudges**: scheduled job checks for stale applications, surfaces in both dashboard and side panel.
4. **Resume tailoring suggestions**: first LLM-powered feature, gated behind explicit opt-in.
5. **Workday/iCIMS adapters**: extension-side parallel track, biggest autofill coverage win.
6. **Interview prep + offer comparison**: rounds out the “full lifecycle” story.
7. **Billing**: introduce paid tier once Tier 2 features exist to justify it.

---

## Open Questions to Resolve Before Building

- Free vs. paid feature split: which of the Tier 2/3 features gate behind a subscription, and at what price point?
- Does the web app need its own job-search/browse experience, or stay purely a dashboard for what the extension has already scraped?
- How long is application/resume data retained after a user goes inactive or deletes their account?
- Which LLM provider, and does the user bring their own API key (lower cost, more friction) or is it bundled into the subscription (simpler UX, your cost to bear)?
