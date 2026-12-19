import { scrapeJob } from '../adapters/index.js';
import { rankPage, restoreOrder } from '../adapters/listings.js';
import { isFilterActive } from '../core/listing-filter.js';
import { createPanel } from '../panel/panel.js';
import { autofillDocument } from './dom-fill.js';
import { startLearning } from './learn.js';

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

// Runs from the manifest on job hosts and from the service worker on demand, so it can run more than once.
if (!globalThis.__jobMeDaddy) {
  // Every frame learns from its own user edits. Only the top frame gets a panel.
  startLearning();
  const panel = window.top === window ? createPanel() : null;
  globalThis.__jobMeDaddy = {
    scrape: () => scrapeJob(globalThis.location, document),
    autofill: (profile, resumeFile, job, learned) => autofillDocument(document, { profile, resumeFile, job, learned }),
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
    }, 1000);
  }
}
