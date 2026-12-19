import { getProfile, getResumeFile } from '../shared/storage.js';
import { getApplications } from '../shared/applications-store.js';
import { getLearnedFields, markLearnedUsed } from '../shared/learned-store.js';
import { isFilterActive } from '../core/listing-filter.js';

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
    return b.pageText.length - a.pageText.length;
  })[0] || null;
}

async function scanTab(tabId) {
  const results = await runInTab(tabId, () => globalThis.__jobMeDaddy.scrape());
  return pickJob(results);
}

function mergeReports(reports) {
  const merged = { filled: [], drafted: [], learned: [], learnedIds: [], skipped: [], review: [], chatFilled: [], chatReview: [] };
  for (const report of reports) {
    for (const key of Object.keys(merged)) merged[key].push(...report[key]);
  }
  merged.learnedIds = [...new Set(merged.learnedIds)];
  return merged;
}

async function handle(message, sender) {
  // Messages from the panel carry their tab. Otherwise fall back to the active tab (for example, the toolbar icon).
  const tabId = sender.tab?.id ?? (await activeTabId());

  if (message.type === 'OPEN_OPTIONS') {
    await chrome.runtime.openOptionsPage();
    return { ok: true };
  }

  if (message.type === 'SCAN') {
    return { job: await scanTab(tabId) };
  }

  if (message.type === 'RANK_LISTINGS') {
    const sort = !!message.sort;
    const filter = { minScore: Number(message.filter?.minScore) || 0, hideApplied: !!message.filter?.hideApplied };
    if (!sort && !isFilterActive(filter)) {
      await runInTab(tabId, () => globalThis.__jobMeDaddy.rankListings(null, false, {}));
      return { listing: null };
    }
    const profile = await getProfile();
    if (!profile) throw new Error('Upload your resume in Options first.');
    // Applied jobs come from the tracker. Only read it when the filter needs it.
    const appliedUrls = filter.hideApplied ? (await getApplications()).map((app) => app.url) : [];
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
    const report = mergeReports(reports);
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
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => globalThis.__jobMeDaddy?.toggle(),
    });
  } catch (error) {
    console.warn('JobMeDaddy: cannot open the panel on this page.', error);
  }
});
