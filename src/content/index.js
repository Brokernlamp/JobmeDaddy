import { looksLikeApplicationPage } from '../adapters/application-form.js';
import { scrapeJob } from '../adapters/index.js';
import { badgePage, isListingPage, rankPage, restoreOrder } from '../adapters/listings.js';
import { isFilterActive } from '../core/listing-filter.js';
import { createPanel } from '../panel/panel.js';
import { startApplyWatch } from './apply-watch.js';
import { autofillDocument, scanAutofillTodo } from './dom-fill.js';
import { runScreenAutofill } from './screen-autofill.js';
import { startLearning } from './learn.js';
import { startMemoryDrop } from './memory-drop.js';
import { startNaukriWatch } from './naukri-watch.js';
import { collectPageContacts, scrollAndCollectContacts, startOutreachWatch } from './outreach-watch.js';

// Job hosts that get the panel on load. Greenhouse and Lever always open it. Naukri, Indeed and Glassdoor open it only on a single posting, not on search results.
// Every other https page stays quiet until it shows a job application form (looksLikeApplicationPage).
const KNOWN_HOSTS = /(^|\.)(greenhouse\.io|lever\.co|naukri\.com|indeed\.[a-z.]+|glassdoor\.[a-z.]+|linkedin\.com)$/;
const AUTO_OPEN_HOSTS = /(^|\.)(greenhouse\.io|lever\.co)$/;
const DETAIL_OPEN_HOSTS = /(^|\.)(naukri\.com|indeed\.[a-z.]+|glassdoor\.[a-z.]+)$/;
const MIN_DETAIL_TEXT = 200;

function shouldAutoOpen() {
  if (AUTO_OPEN_HOSTS.test(location.hostname)) return true;
  if (DETAIL_OPEN_HOSTS.test(location.hostname)) {
    const job = scrapeJob(globalThis.location, document);
    return job.kind === 'job' && job.source !== 'generic' && String(job.pageText || job.description || '').length >= MIN_DETAIL_TEXT;
  }
  return !KNOWN_HOSTS.test(location.hostname) && looksLikeApplicationPage(globalThis.location, document);
}

async function badgeCurrentListing() {
  if (window.top !== window || !isListingPage(globalThis.location, document)) return;
  try {
    const res = await chrome.runtime.sendMessage({ type: 'GET_BADGE_DATA' });
    if (res?.profile) {
      badgePage(globalThis.location, document, res.profile, res.appliedUrls || []);
    }
  } catch {
    // Ignore when background is not ready or profile is missing.
  }
}

// Panel and watchers for the top frame. They start once: on load for known job hosts, when a page shows an application form, or on a toolbar click.
let panel = null;
let learning = false;
let openedForHref = '';
let formWatchTimer = null;

function startLearningOnce() {
  if (learning) return;
  learning = true;
  startLearning();
}

// Auto-badge newly scrolled or paginated job cards on search results pages.
function observeListings() {
  if (!document.body) return;
  let badgeTimer = null;
  const listingObserver = new MutationObserver(() => {
    if (badgeTimer || !isListingPage(globalThis.location, document)) return;
    badgeTimer = setTimeout(() => {
      badgeTimer = null;
      badgeCurrentListing();
    }, 350);
  });
  listingObserver.observe(document.body, { childList: true, subtree: true });
}

function ensurePanel() {
  if (window.top !== window) return null;
  if (panel) return panel;
  panel = createPanel();
  startLearningOnce();
  startNaukriWatch(panel);
  startApplyWatch(panel);
  startOutreachWatch();
  startMemoryDrop();
  badgeCurrentListing();
  observeListings();
  return panel;
}

// Opens the panel once per URL, so a panel the user closed does not reopen on the same page.
function openPanelForPage() {
  const current = ensurePanel();
  if (!current || openedForHref === location.href) return;
  openedForHref = location.href;
  current.open();
}

function checkForApplicationForm() {
  if (window.top !== window || KNOWN_HOSTS.test(location.hostname) || panel) return;
  if (looksLikeApplicationPage(globalThis.location, document)) {
    openPanelForPage();
    return;
  }

  const applyContext =
    /\/(apply|application)(?:\/|$)/i.test(location.pathname) ||
    /\b(job application|application form)\b/i.test(`${document.title} ${document.body?.innerText || ''}`.slice(0, 3000));
  const visibleFields = [...document.querySelectorAll('input, textarea, select')].filter((element) => {
    if (element.closest('jobmedaddy-panel') || element.disabled) return false;
    const type = String(element.type || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image', 'password', 'checkbox', 'radio', 'search'].includes(type)) return false;
    return element.getClientRects().length > 0;
  });
  if (applyContext && visibleFields.length > 0) openPanelForPage();
}

// Other sites: a light observer re-checks the page (at most once a second) until the panel opens.
function watchForApplicationForm() {
  if (window.top !== window || KNOWN_HOSTS.test(location.hostname) || !document.body) return;
  const observer = new MutationObserver(() => {
    if (panel) {
      observer.disconnect();
      return;
    }
    if (formWatchTimer) return;
    formWatchTimer = setTimeout(() => {
      formWatchTimer = null;
      checkForApplicationForm();
    }, 1000);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// Runs from the manifest on every https page and from the service worker on demand, so it can run more than once.
if (!globalThis.__jobMeDaddy) {
  globalThis.__jobMeDaddy = {
    scrape: () => scrapeJob(globalThis.location, document),
    autofill: (profile, resumeFile, job, learned) => autofillDocument(document, { profile, resumeFile, job, learned }),
    // Screen autofill runs only in the top frame. Iframes return null, so the service worker gets one report.
    screenAutofill: (job, targets) => (window.top === window ? runScreenAutofill(document, job, targets) : null),
    scanAutofillTodo: () => scanAutofillTodo(document),
    badgeListings: (profile, appliedUrls) => badgePage(globalThis.location, document, profile, appliedUrls),
    getPageContacts: (profile) => collectPageContacts(document, profile),
    scrollScanContacts: (profile) => scrollAndCollectContacts(document, window, profile),
    // Sorts a search results page by match (sort: true) and hides cards that fail the filter.
    // With no sort and no filter, the original page order comes back.
    rankListings: (profile, sort, filter) => {
      if (!sort && !isFilterActive(filter)) {
        restoreOrder();
        return null;
      }
      return rankPage(globalThis.location, document, profile, { sort, filter });
    },
    // The toolbar button creates the panel on any site, then toggles it.
    toggle: () => ensurePanel()?.toggle(),
  };

  if (KNOWN_HOSTS.test(location.hostname)) {
    // Every frame of a job host learns from its own user edits.
    startLearningOnce();
    if (shouldAutoOpen()) openPanelForPage();
    else ensurePanel();
  }

  if (window.top === window) {
    checkForApplicationForm();
    watchForApplicationForm();

    // Single-page apps change the job without reloading. Re-scan when the URL changes.
    let lastHref = location.href;
    setInterval(() => {
      if (location.href === lastHref) return;
      lastHref = location.href;
      // A sort applies to the page it was run on, so put the original order back on the new page.
      restoreOrder();
      if (shouldAutoOpen()) openPanelForPage();
      else panel?.refresh().catch(() => {});
      if (panel) badgeCurrentListing();
    }, 1000);
  }
}

