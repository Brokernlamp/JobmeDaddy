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
4. (Optional) Add your Gemini API key in the Apply tab with **Set API key**, or in Options under **AI Autofill & Outreach**. The key is stored only in your browser. It is used for unresolved, non-sensitive autofill questions and LinkedIn outreach.

If Gemini cannot help, the Apply report explains common issues such as an invalid key, usage limit, network problem, or timeout. Other fields can still be filled; unanswered fields stay available for your review.

For AI-assisted dropdowns with many choices, JobMeDaddy keeps the prompt small and prioritizes choices supported by your saved profile. Fields it cannot answer confidently stay available for review.

## How to use it

1. Open a job posting. On Greenhouse and Lever the side panel opens by itself. On Naukri, Indeed, and Glassdoor it opens on a single job posting, not on search results. On any other site it opens when the page shows a job application form. You can always click the JobMeDaddy icon to show or hide it.
2. The panel shows the job title, the match score, and what is missing. Use the grab tab on the panel's left edge to tuck it away.
3. Click **Autofill this application**. It fills the form, checks each value, and if some fields are still open and you have a Gemini key, it also runs the AI screen pass automatically. The checklist in the Apply tab updates as each field is filled. Date fields accept a full date from Options, including calendar pickers that open on click. Date of birth is filled only from the **Date of birth** you save in Options; if it is empty, the field goes to **Needs your input**.
4. Read the report. Fix the fields listed under **Needs your input**.
5. Press **Submit** yourself. The extension never submits.

**AI screen pass** (part of **Autofill this application**, needs a Gemini key, runs only when fields are still open after the normal pass): JobMeDaddy captures the visible tab, sends the screenshot to Gemini, and gets back the fields to fill and where they are on screen. It then fills those controls with the same safety checks as normal autofill. It never overwrites a field that already has a value, never uploads files, never follows links, and never clicks submit-like buttons. Keep the job tab in front while it runs, because Chrome captures only the tab in front. If Chrome blocks the screenshot, set JobMeDaddy's **Site access** to **On all sites** in `chrome://extensions`, or click the JobMeDaddy icon on that tab first. Limits: it sees only the visible part of the page, so it scrolls in up to 6 steps; forms inside iframes can be seen but not filled; labels are approximate, so check the report.

For an unresolved custom dropdown, JobMeDaddy briefly opens it to read the available choices, then uses profile-supported evidence to choose and verify a matching option. If it cannot find or verify a safe match, the field stays in the report for you to review.

To replace your resume, click **Re-upload resume** in the panel. It opens Options.

**Job search results.** On a results page each job card shows a **Skills** match percentage and an **Experience** check. A green **✓ Experience** means your years fall inside the range on the card (for example "3-5 Yrs" means 3 to 5 years, and "10+ Yrs" means 10 or more). A red **✕ Experience** means they do not. A grey **Experience —** means the card or your resume has no years to compare. On Naukri, the **Naukri filters** card in the panel sets the **Jobs posted** filter (last 1, 3, 7, 15, or 30 days) and the **Years of experience** filter (0 to 30, or any). Picking a value reloads the results with `jobAge` or `experience` in the page address. Other Naukri search filters are not in the panel yet.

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

- **Send Email** opens a Gmail draft with the subject `Applying for {your search keywords}` (words such as hiring, email and phone are removed) and your resume attached. If no resume is saved, the body says it is available on request instead.
- **Bulk Email** adds the selected addresses to one draft's To field, 50 at a time. It opens one Gmail tab per batch, not one tab per person. Recipients in a batch can see each other's addresses.
- Check the attached resume in each Gmail tab before you send.

## What it does not do

- It does not fill salary, demographic, work-authorization, referral-source, or password questions.
- It does not tick checkboxes or pick radio buttons. Do those yourself.
- It writes a short draft for "why do you want to work here" boxes. Edit it before you submit.

## Privacy

Your resume, answers, and settings are stored in this browser (`chrome.storage.local`). JobMeDaddy has no server and no account. Form scanning and profile matching happen locally. If a non-sensitive field cannot be filled from your profile or confirmed saved answers, the extension can send a short description of that field, its available choices, and only relevant profile and job-posting facts to Google's Gemini API using your own key. It does not send the full page HTML or the field's current value. When available, Chrome's local AI is tried first.

AI-generated answers are cached in your browser for up to 90 days only after the form confirms that it accepted them. The cache is tied to the current profile and job context.

Chrome shows a warning that JobMeDaddy can "read and change your data on all websites" when you install it. This broad HTTPS access is needed to support application forms on company career sites that are not on a fixed allowlist. It reads pages locally; page details are sent to Gemini only for unresolved, non-sensitive fields when you choose to use AI with your key.

## Developer setup

Only needed if you want to change the code.

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm test` to run the test suite.
4. Run `npm run build` to rebuild `dist/`, then load `dist/` with **Load unpacked** as above.
5. Run `npm run release` to build `release/JobMeDaddy-v<version>.zip` for a GitHub Release.

After a rebuild, click the reload icon for JobMeDaddy on `chrome://extensions`.
