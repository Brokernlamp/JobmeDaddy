# JobMeDaddy

JobMeDaddy is a Chrome extension. It reads your resume once, shows how well you match a job posting, and fills in application forms. It never clicks Submit. Your resume stays in your browser.

Works on Greenhouse, Lever, Naukri, Indeed, Glassdoor, and LinkedIn job pages, on any other site that shows a job application form, and on Gmail for outreach.

## Install (for users)

You need Google Chrome (or another Chromium browser such as Edge or Brave).

1. Go to the **Releases** page of this GitHub repository and download **JobMeDaddy-v1.0.2.zip** from the latest release.
2. Find the downloaded zip (usually in your **Downloads** folder). Right-click it and choose **Extract All** (Windows) or double-click it (Mac). You now have a folder called **JobMeDaddy-v1.0.2**. Keep this folder somewhere permanent, such as **Documents**. Do not delete it after installing.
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
4. (Optional) Paste your own Gemini API key under **AI Outreach** and click **Save Gemini Key**. The key is stored only in your browser. It is used to suggest LinkedIn search terms. Without a key, the search still works with a basic query, and outreach emails use a short built-in template.

## How to use it

1. Open a job posting. On Greenhouse and Lever the side panel opens by itself. On Naukri, Indeed, and Glassdoor it opens on a single job posting, not on search results. On any other site it opens when the page shows a job application form. You can always click the JobMeDaddy icon to show or hide it.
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
5. To use a saved answer on any field, drag its text from the panel and drop it into the field. Drag-and-drop works on unconfirmed answers too, and it does not change what is saved.

An answer saved as **Introduction** also fills questions such as "Tell me about yourself" once it is confirmed.

## Outreach

On a LinkedIn post or search page, the panel lists people and email addresses it finds.

- **Send Email** opens a Gmail draft with a short introduction and your resume attached.
- **Bulk Email** adds the selected addresses to one draft's To field, 50 at a time. It opens one Gmail tab per batch, not one tab per person. Recipients in a batch can see each other's addresses.
- Check the attached resume in each Gmail tab before you send.

## What it does not do

- It does not fill salary, demographic, work-authorization, referral-source, or password questions.
- It does not tick checkboxes or pick radio buttons. Do those yourself.
- It writes a short draft for "why do you want to work here" boxes. Edit it before you submit.

## Privacy

Your resume, answers, and settings are stored only in this browser (`chrome.storage.local`). JobMeDaddy has no server and no account. The only outside request is to Google's Gemini API, and only when you use AI outreach with your own key.

Chrome shows a warning that JobMeDaddy can "read and change your data on all websites" when you install it. This is needed so it can notice a job application form on any site. It reads the page on your computer only. It does not send page content anywhere.

## Developer setup

Only needed if you want to change the code.

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm test` to run the test suite.
4. Run `npm run build` to rebuild `dist/`, then load `dist/` with **Load unpacked** as above.
5. Run `npm run release` to build `release/JobMeDaddy-v<version>.zip` for a GitHub Release.

After a rebuild, click the reload icon for JobMeDaddy on `chrome://extensions`.
