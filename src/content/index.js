import { scrapeJob } from '../adapters/index.js';
import { badgePage, isListingPage, rankPage, restoreOrder } from '../adapters/listings.js';
import { isFilterActive } from '../core/listing-filter.js';
import { createPanel } from '../panel/panel.js';
import { startApplyWatch } from './apply-watch.js';
import { autofillDocument } from './dom-fill.js';
import { startLearning } from './learn.js';
import { startNaukriWatch } from './naukri-watch.js';
import { collectPageContacts, scrollAndCollectContacts, startOutreachWatch } from './outreach-watch.js';

// Same hosts as the content_scripts entry in extension/manifest.json.
// Greenhouse and Lever always open the panel. Naukri and Indeed open it only on a single posting, not on search results.
const AUTO_OPEN_HOSTS = /(^|\.)(greenhouse\.io|lever\.co)$/;
const DETAIL_OPEN_HOSTS = /(^|\.)(naukri\.com|indeed\.com)$/;
const MIN_DETAIL_TEXT = 200;

function shouldAutoOpen() {
  if (AUTO_OPEN_HOSTS.test(location.hostname)) return true;
  if (!DETAIL_OPEN_HOSTS.test(location.hostname)) return false;
  const job = scrapeJob(globalThis.location, document);
  return job.kind === 'job' && job.source !== 'generic' && job.pageText.length >= MIN_DETAIL_TEXT;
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

// Runs from the manifest on job hosts and from the service worker on demand, so it can run more than once.
if (!globalThis.__jobMeDaddy) {
  // Every frame learns from its own user edits. Only the top frame gets a panel.
  startLearning();
  const panel = window.top === window ? createPanel() : null;
  globalThis.__jobMeDaddy = {
    scrape: () => scrapeJob(globalThis.location, document),
    autofill: (profile, resumeFile, job, learned) => autofillDocument(document, { profile, resumeFile, job, learned }),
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
    toggle: () => panel?.toggle(),
  };
  if (panel && shouldAutoOpen()) panel.open();
  if (panel) {
    startNaukriWatch(panel);
    startApplyWatch(panel);
    startOutreachWatch();
    badgeCurrentListing();

    // Auto-badge newly scrolled/paginated job cards on search results pages.
    let badgeTimer = null;
    if (document.body) {
      const listingObserver = new MutationObserver(() => {
        if (badgeTimer || !isListingPage(globalThis.location, document)) return;
        badgeTimer = setTimeout(() => {
          badgeTimer = null;
          badgeCurrentListing();
        }, 350);
      });
      listingObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  // Single-page apps change the job without reloading. Re-scan when the URL changes.
  if (panel) {
    let lastHref = location.href;
    setInterval(() => {
      if (location.href === lastHref) return;
      lastHref = location.href;
      // A sort applies to the page it was run on, so put the original order back on the new page.
      restoreOrder();
      if (shouldAutoOpen()) panel.open();
      else panel.refresh().catch(() => {});
      badgeCurrentListing();
    }, 1000);
  }
}
