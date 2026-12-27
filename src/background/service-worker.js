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
import {
  cacheVerifiedAutofillAnswers,
  deleteAutofillAiCacheEntries,
  generateLinkedInQueries,
  planAgentActions,
  planScreenAutofillStep,
  resolveAutofillField,
  extractResumeKnowledge,
  resolveAutofillFields,
} from './gemini-client.js';
import { getAutofillAiCache } from '../shared/storage.js';
import { normalizeAutofillCacheKey } from '../core/autofill-ai.js';
import { getMarketFilters, getOutreachLogs, recordOutreach } from '../shared/outreach-store.js';
import { buildGmailComposeUrl } from '../core/outreach.js';
import { mergeAutofillReports } from '../core/autofill-report.js';

function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    // The tab may already be loaded before this listener starts, so check its current state first.
    chrome.tabs.get(tabId).then((tab) => {
      if (tab?.status === 'complete') resolve();
    }).catch(() => {});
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

// Returns true once the resume is set on Gmail's file input.
async function attachResumeInGmailTab(tabId, resumeFile) {
  if (!resumeFile?.base64 || !resumeFile?.name) return false;
  await waitForTabComplete(tabId);
  // Gmail is a single-page app and may take a while to render the compose file input.
  for (let attempt = 0; attempt < 40; attempt++) {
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
      if (results?.[0]?.result) return true;
    } catch {
      // Gmail compose may still be initializing.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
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
    const resumeFile = await getResumeFile();
    const tab = await chrome.tabs.create({ url, active: true });
    // Wait for the attach so the reply is truthful and the next compose does not start early.
    const attachedResume = tab?.id && resumeFile ? await attachResumeInGmailTab(tab.id, resumeFile).catch(() => false) : false;
    return { ok: true, attachedResume };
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

  if (message.type === 'AI_AGENT_PLAN') {
    return planAgentActions({
      observation: message.observation,
      profile: message.profile,
      job: message.job,
      learned: message.learned,
    });
  }

  if (message.type === 'EXTRACT_RESUME_KNOWLEDGE') {
    return { knowledge: await extractResumeKnowledge(message.text) };
  }

  if (message.type === 'AI_AUTOFILL_FIELDS') {
    return resolveAutofillFields({
      profile: message.profile,
      job: message.job,
      fields: message.fields,
      learned: message.learned,
    });
  }

  if (message.type === 'GET_AUTOFILL_AI_CACHE') {
    const cache = await getAutofillAiCache();
    const now = Date.now();
    const answers = {};
    for (const field of (Array.isArray(message.fields) ? message.fields : []).slice(0, 20)) {
      const key = normalizeAutofillCacheKey(field);
      const entry = key ? cache[key] : null;
      if (entry?.answer && Number(entry.updatedAt || 0) + 1000 * 60 * 60 * 24 * 90 > now) {
        answers[field.id] = entry.answer;
      }
    }
    return { answers };
  }

  if (message.type === 'CACHE_VERIFIED_AUTOFILL_ANSWERS') {
    return cacheVerifiedAutofillAnswers(message.entries);
  }

  if (message.type === 'DELETE_REJECTED_AUTOFILL_AI_CACHE') {
    return deleteAutofillAiCacheEntries(message.fields);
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

  if (message.type === 'SCREEN_AUTOFILL') {
    const profile = await getProfile();
    if (!profile) throw new Error('Upload your resume in Options first.');
    const job = await scanTab(tabId);
    const targets = Array.isArray(message.targets) ? message.targets : [];
    // Only the top frame returns an outcome. Iframes return null and runInTab drops them.
    const [outcome] = await runInTab(tabId, (j, t) => globalThis.__jobMeDaddy.screenAutofill(j, t), [job, targets]);
    if (!outcome) throw new Error('Screen autofill could not run on this page.');
    if (outcome.error) throw new Error(`Screen autofill stopped: ${outcome.error}`);
    return { report: outcome.report, job };
  }

  // Called from the content script loop. It captures the visible tab and asks Gemini for the next actions.
  if (message.type === 'SCREEN_AUTOFILL_STEP') {
    const profile = await getProfile();
    if (!profile) throw new Error('Upload your resume in Options first.');
    const tab = sender.tab;
    if (!tab || tab.windowId === undefined) throw new Error('Screen autofill needs a browser tab.');
    // captureVisibleTab captures whatever tab is in front in the window, not the job tab.
    // Check that the job tab is still in front, or the screenshot would show a different page.
    const current = await chrome.tabs.get(tab.id);
    if (!current.active) {
      throw new Error('Keep the job application tab open in front while screen autofill runs. Switch back to it and try again.');
    }
    let dataUrl;
    try {
      dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 80 });
    } catch (error) {
      throw new Error(
        `Chrome blocked the screenshot of this tab (${error.message}). Fix: open chrome://extensions, find JobMeDaddy, ` +
          'set Site access to "On all sites" (or add this site), then reload the job page. ' +
          'Or click the JobMeDaddy icon in the toolbar while this tab is open, then run the AI screen autofill again.',
      );
    }
    const screenshot = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const plan = await planScreenAutofillStep({
      profile,
      job: message.job,
      step: message.step,
      history: message.history,
      screenshot,
      targets: Array.isArray(message.targets) ? message.targets : [],
    });
    return { plan };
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
