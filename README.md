# JobMeDaddy

JobMeDaddy is a Chrome extension. It reads your resume once, shows how well you match a job posting, and fills in application forms. It never clicks Submit. Your resume stays in your browser.

Works on Greenhouse, Lever, Naukri, Indeed, and LinkedIn job pages, and on Gmail for outreach.

## Install (for users)

You need Google Chrome (or another Chromium browser such as Edge or Brave).

1. Go to the **Releases** page of this GitHub repository and download **JobMeDaddy-v1.0.0.zip** from the latest release.
2. Find the downloaded zip (usually in your **Downloads** folder). Right-click it and choose **Extract All** (Windows) or double-click it (Mac). You now have a folder called **JobMeDaddy-v1.0.0**. Keep this folder somewhere permanent, such as **Documents**. Do not delete it after installing.
3. Open Chrome and type `chrome://extensions` in the address bar. Press Enter.
4. Turn on **Developer mode** (switch at the top-right).
5. Click **Load unpacked**.
6. Select the folder you extracted in step 2 (the one that contains `manifest.json`), then click **Select Folder** (Windows) or **Open** (Mac).
7. Click the puzzle-piece icon in Chrome's toolbar and pin **JobMeDaddy** so it is easy to find.

### Update to a new version

1. Download the new zip from the Releases page and extract it.
2. Replace the old folder with the new one, or delete the old folder and load the new one with **Load unpacked**.
3. Go to `chrome://extensions` and click the reload icon on the JobMeDaddy card.

## First-time setup

1. Right-click the JobMeDaddy icon and choose **Options**.
2. Choose your PDF or DOCX resume, then click **Read resume**.
3. Check every field and fix anything wrong. Click **Save**.
4. (Optional) Paste your own Gemini API key under **AI Outreach** and click **Save Gemini Key**. The key is stored only in your browser. Without a key, outreach drafts use a built-in template.

## How to use it

1. Open a job posting. On Greenhouse and Lever the side panel opens by itself. On other sites, click the JobMeDaddy icon to show it.
2. The panel shows the job title, the match score, and what is missing. Use the grab tab on the panel's left edge to tuck it away.
3. Click **Autofill this application**.
4. Read the report. Fix the fields listed under **Needs your input**.
5. Press **Submit** yourself. The extension never submits.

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

Your resume, answers, and settings are stored only in this browser (`chrome.storage.local`). JobMeDaddy has no server and no account. The only outside request is to Google's Gemini API, and only when you use AI outreach with your own key.

## Developer setup

Only needed if you want to change the code.

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm test` to run the test suite.
4. Run `npm run build` to rebuild `dist/`, then load `dist/` with **Load unpacked** as above.
5. Run `npm run release` to build `release/JobMeDaddy-v<version>.zip` for a GitHub Release.

After a rebuild, click the reload icon for JobMeDaddy on `chrome://extensions`.

Progress and open decisions are in [PROGRESS.md](./PROGRESS.md).
