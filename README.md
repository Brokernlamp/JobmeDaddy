# JobMeDaddy

A personal Chrome extension (Manifest V3). It reads your resume once, shows how well you match a job posting, and fills in application forms. It never clicks Submit.

## Set up (first time)

1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run `npm install`.
4. Run `npm run build`. This creates a `dist/` folder.
5. Open Chrome and go to `chrome://extensions`.
6. Turn on **Developer mode** (top-right switch).
7. Click **Load unpacked** and select the `dist/` folder.
8. Click the puzzle-piece icon in Chrome's toolbar and pin **JobMeDaddy**.

## Use it

1. Right-click the JobMeDaddy icon and choose **Options**. Choose your PDF or DOCX resume, then click **Read resume**.
2. Check every field and fix anything wrong. Click **Save**.
3. Open a job posting. On Greenhouse and Lever the side panel opens by itself. On other sites, click the JobMeDaddy icon to show it.
4. The panel shows the job title, the match score, and what is missing. Use the grab tab on the panel's left edge to tuck it away.
5. Click **Autofill this application**.
6. Read the report. Fix the fields listed under **Needs your input**.
7. Press **Submit** yourself. The extension never submits.

To replace your resume, click **Re-upload resume** in the panel. It opens Options.

## Learned answers

When you type into a blank field, or fix a value the extension filled in, JobMeDaddy saves that answer for next time.

1. Open the panel and find **Review learned fields**.
2. New answers are waiting for review. Click **Confirm** to use one for autofill.
3. Click **Edit** to change an answer, or **Delete** to remove it.
4. Only confirmed answers fill fields automatically. Salary and other sensitive fields are never saved or filled.

## What it does not do

- It does not fill salary, demographic, work-authorization, referral-source, or password questions.
- It does not tick checkboxes or pick radio buttons. Do those yourself.
- It writes a short draft for "why do you want to work here" boxes. Edit it before you submit.

## Privacy

Your resume is stored only in this browser (`chrome.storage.local`). Nothing is sent to a server.

## Development

- `npm test` runs the parser, matching, scraping, field-rule, and learned-answer tests.
- `npm run build` rebuilds `dist/`. After a rebuild, click the reload icon for JobMeDaddy on `chrome://extensions`.
- Progress and open decisions are in [PROGRESS.md](./PROGRESS.md).
