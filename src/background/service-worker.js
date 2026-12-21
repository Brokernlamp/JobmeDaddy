import { getProfile, getResumeFile } from '../shared/storage.js';
import { getApplications } from '../shared/applications-store.js';
import {
  confirmLearned,
  deleteLearned,
  editLearned,
  getLearnedFields,
  markLearnedUsed,
  recordLearnedValue,
} from '../shared/learned-store.js';
import { isFilterActive, DEFAULT_LISTING_FILTER } from '../core/listing-filter.js';
import { generateLinkedInQueries, resolveAutofillField, resolveAutofillFields } from './gemini-client.js';
import { getMarketFilters, getOutreachLogs, recordOutreach } from '../shared/outreach-store.js';
import { buildGmailComposeUrl } from '../core/outreach.js';
import { mergeAutofillReports } from '../core/autofill-report.js';

function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      resolve();
    }, timeoutMs);
    function onUpdated(updatedId, info) {
      if (updatedId === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

async function attachResumeInGmailTab(tabId, resumeFile) {
  if (!resumeFile?.base64 || !resumeFile?.name) return;
  await waitForTabComplete(tabId);
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: (file) => {
          const input = document.querySelector('input[type="file"][name="Filedata"], div[role="dialog"] input[type="file"], input[type="file"]');
          if (!input) return false;
          const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
          const dt = new DataTransfer();
          dt.items.add(new File([bytes], file.name, { type: file.type || 'application/pdf' }));
          input.files = dt.files;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        },
        args: [resumeFile],
      });
      if (results?.[0]?.result) return;
    } catch {
      // Gmail compose may still be initializing.
    }
    await new Promise((r) => setTimeout(r, 600));
  }
}

// Runs a function inside every frame of a tab, after injecting the content bundle.
async function runInTab(tabId, func, args = []) {
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['content.js'] });
    const injections = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func, args });
    return injections.map((injection) => injection.result).filter(Boolean);
  } catch (error) {
    throw new Error(`This page can't be read by the extension (${error.message}). Try a normal job posting page.`);
  }
}

async function activeTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id === undefined) throw new Error('No active tab found.');
  return tab.id;
}

// Prefer a site adapter result over the generic fallback, then the longest description.
function pickJob(results) {
  return [...results].sort((a, b) => {
    if ((a.source === 'generic') !== (b.source === 'generic')) return a.source === 'generic' ? 1 : -1;
    return String(b.pageText || b.description || '').length - String(a.pageText || a.description || '').length;
  })[0] || null;
}

async function scanTab(tabId) {
  const results = await runInTab(tabId, () => globalThis.__jobMeDaddy.scrape());
  return pickJob(results);
}

async function handle(message, sender) {
  // Messages from the panel carry their tab. Otherwise fall back to the active tab (for example, the toolbar icon).
  const tabId = sender.tab?.id ?? (await activeTabId());

  if (message.type === 'OPEN_OPTIONS') {
    await chrome.runtime.openOptionsPage();
    return { ok: true };
  }

  if (message.type === 'OPEN_TAB') {
    await chrome.tabs.create({ url: message.url });
    return { ok: true };
  }

  if (message.type === 'OPEN_GMAIL_COMPOSE') {
    const url = buildGmailComposeUrl({
      to: message.to || '',
      subject: message.subject || '',
      body: message.body || '',
    });
    const [tab, resumeFile] = await Promise.all([
      chrome.tabs.create({ url, active: true }),
      getResumeFile(),
    ]);
    if (tab?.id && resumeFile) {
      const attaching = attachResumeInGmailTab(tab.id, resumeFile).catch(() => {});
      // Bulk sends wait here so the next compose does not start before this resume is attached.
      if (message.waitForAttach) await attaching;
    }
    return { ok: true, attachedResume: Boolean(resumeFile) };
  }

  if (message.type === 'GENERATE_LINKEDIN_QUERIES') {
    const profile = await getProfile();
    if (!profile) throw new Error('Upload your resume in Options first.');
    return generateLinkedInQueries(profile);
  }

  if (message.type === 'AI_AUTOFILL_FIELD') {
    return resolveAutofillField({
      profile: message.profile,
      job: message.job,
      field: message.field,
      learned: message.learned,
    });
  }

  if (message.type === 'AI_AUTOFILL_FIELDS') {
    return resolveAutofillFields({
      profile: message.profile,
      job: message.job,
      fields: message.fields,
      learned: message.learned,
    });
  }

  if (message.type === 'AUTOFILL_TODO') {
    const todoLists = await runInTab(tabId, () => globalThis.__jobMeDaddy.scanAutofillTodo());
    const seen = new Set();
    const todo = todoLists.flatMap((list) => Array.isArray(list) ? list : []).filter((item) => {
      if (!item) return false;
      const key = `${item.label}|${item.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { todo };
  }

  if (message.type === 'RECORD_OUTREACH') {
    const entry = await recordOutreach(message.entry || {});
    return { entry };
  }

  if (message.type === 'GET_OUTREACH_DATA') {
    const [logs, marketFilters] = await Promise.all([getOutreachLogs(), getMarketFilters()]);
    return { logs, marketFilters };
  }

  if (message.type === 'GET_LEARNED_FIELDS') {
    return { learned: await getLearnedFields() };
  }

  if (message.type === 'RECORD_LEARNED_FIELD') {
    const entry = await recordLearnedValue({
      fingerprint: message.fingerprint,
      value: message.value,
      label: message.label,
      site: message.site,
    });
    return { entry };
  }

  if (message.type === 'CONFIRM_LEARNED_FIELD') {
    await confirmLearned(message.id);
    return { ok: true };
  }

  if (message.type === 'EDIT_LEARNED_FIELD') {
    await editLearned(message.id, message.value);
    return { ok: true };
  }

  if (message.type === 'DELETE_LEARNED_FIELD') {
    await deleteLearned(message.id);
    return { ok: true };
  }

  if (message.type === 'MARK_LEARNED_FIELDS_USED') {
    await markLearnedUsed(Array.isArray(message.ids) ? message.ids : []);
    return { ok: true };
  }

  if (message.type === 'SCAN') {
    return { job: await scanTab(tabId) };
  }

  if (message.type === 'GET_BADGE_DATA') {
    const [profile, applications] = await Promise.all([getProfile(), getApplications()]);
    return { profile, appliedUrls: applications.map((app) => app.url) };
  }

  if (message.type === 'RANK_LISTINGS') {
    const sort = !!message.sort;
    const raw = message.filter || {};
    const filter = {
      ...DEFAULT_LISTING_FILTER,
      ...raw,
      minScore: Number(raw.minScore) || 0,
      hideApplied: !!raw.hideApplied,
      salaryOnly: !!raw.salaryOnly,
      maxMissingSkills:
        raw.maxMissingSkills === '' || raw.maxMissingSkills === null || raw.maxMissingSkills === undefined
          ? null
          : Number(raw.maxMissingSkills),
    };
    const profile = await getProfile();
    if (!sort && !isFilterActive(filter)) {
      await runInTab(tabId, () => globalThis.__jobMeDaddy.rankListings(null, false, {}));
      if (profile) {
        const appliedUrls = (await getApplications()).map((app) => app.url);
        await runInTab(tabId, (p, urls) => globalThis.__jobMeDaddy.badgeListings(p, urls), [profile, appliedUrls]);
      }
      return { listing: null };
    }
    if (!profile) throw new Error('Upload your resume in Options first.');
    const appliedUrls = (await getApplications()).map((app) => app.url);
    const results = await runInTab(
      tabId,
      (p, s, f) => globalThis.__jobMeDaddy.rankListings(p, s, f),
      [profile, sort, { ...filter, appliedUrls }],
    );
    const listing = results.find((result) => result && result.listings);
    if (!listing) throw new Error('No job search results found on this page. Open a Naukri or Indeed job search page first.');
    return { listing };
  }

  if (message.type === 'AUTOFILL') {
    const profile = await getProfile();
    if (!profile) throw new Error('Upload your resume in Options first.');
    const resumeFile = await getResumeFile();
    const learned = await getLearnedFields();
    const job = await scanTab(tabId);
    const reports = await runInTab(
      tabId,
      (p, file, j, entries) => globalThis.__jobMeDaddy.autofill(p, file, j, entries),
      [profile, resumeFile, job, learned],
    );
    const report = mergeAutofillReports(reports);
    await markLearnedUsed(report.learnedIds).catch((error) => console.warn('JobMeDaddy: could not record learned usage.', error));
    return { report, job };
  }

  throw new Error(`Unknown message: ${message.type}`);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  handle(message, sender).then(sendResponse, (error) => sendResponse({ error: error.message }));
  return true;
});

// The toolbar icon shows or hides the panel on any page. Job hosts also get it automatically via the manifest.
// Chrome blocks scripts on pages such as chrome:// and the Chrome Web Store, so a failed click shows a "!" badge with the reason.
const ACTION_TITLE = 'Show or hide JobMeDaddy';
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => globalThis.__jobMeDaddy?.toggle(),
    });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
    await chrome.action.setTitle({ tabId: tab.id, title: ACTION_TITLE });
  } catch (error) {
    console.warn('JobMeDaddy: cannot open the panel on this page.', error);
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#b00020' });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({
      tabId: tab.id,
      title: "JobMeDaddy can't run on this page. Open a normal website or a job page, then click the icon again.",
    });
  }
});
