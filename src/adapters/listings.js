// Search results pages (Naukri, Indeed): reads job cards, and sorts them by match with CSS order.
// Nodes are never moved or removed, so React-managed lists keep working. Restoring puts back the saved inline styles.
import { rankOrder, scoreCard } from '../core/listing-rank.js';
import { hiddenListingKeys } from '../core/listing-filter.js';

const text = (node) => (node ? node.innerText || node.textContent || '' : '').trim();
const firstLine = (node) => text(node).split('\n')[0].trim();

const SITES = [
  {
    name: 'naukri',
    matches: (location) => /(^|\.)naukri\.com$/.test(location.hostname),
    cardNodes: (doc) => [...doc.querySelectorAll('.srp-jobtuple-wrapper')],
    read(node, index) {
      const link = node.querySelector('a.title, a[href*="job-listings"]');
      const url = link?.href || '';
      return {
        key: url || `naukri-${index}`,
        url,
        title: text(node.querySelector('a.title, .title')),
        company: firstLine(node.querySelector('.comp-name')),
        experience: text(node.querySelector('.exp-wrap, .exp')),
        salary: text(node.querySelector('.sal-wrap, .sal')),
        location: text(node.querySelector('.loc-wrap, .loc')),
        snippet: text(node.querySelector('.job-desc')),
        tags: [...node.querySelectorAll('.tag-li')].map(text).filter(Boolean),
      };
    },
  },
  {
    name: 'indeed',
    matches: (location) => /(^|\.)indeed\.com$/.test(location.hostname),
    // Each result is one <li> or table cell. Several anchors can point to the same card, so the cards are de-duplicated.
    cardNodes: (doc) => {
      const nodes = [...doc.querySelectorAll('a[data-jk]')]
        .map((anchor) => anchor.closest('li, td.resultContent, .job_seen_beacon'))
        .filter(Boolean);
      return [...new Set(nodes)];
    },
    read(node) {
      const anchor = node.querySelector('a[data-jk]');
      return {
        key: anchor?.dataset.jk || '',
        url: anchor?.href || '',
        title: firstLine(node.querySelector('h2.jobTitle, h2 a, h3.jobTitle')),
        company: firstLine(node.querySelector('[data-testid="company-name"], .companyName')),
        experience: '',
        salary: firstLine(node.querySelector('[data-testid="attribute_snippet_testid"], .salary-snippet-container')),
        location: firstLine(node.querySelector('[data-testid="text-location"], .companyLocation')),
        snippet: text(node.querySelector('.job-snippet, [data-testid="jobsnippet_footer"]')),
        tags: [],
      };
    },
  },
];

// Saved inline styles per parent, so restoring the page order is exact.
const saved = new Map();
// Saved display value per hidden card.
const hiddenCards = new Map();

/** Finds the results on this page. Returns null when this is not a supported results page. */
function findResults(location, doc) {
  const site = SITES.find((candidate) => candidate.matches(location));
  if (!site) return null;
  const nodes = site.cardNodes(doc);
  if (nodes.length === 0) return null;
  return { site, nodes };
}

export function isListingPage(location, doc) {
  return findResults(location, doc) !== null;
}

/** Puts the cards in the given key order. Cards not in the list keep their place after the ranked ones. */
function applyOrder(cardsByNode, orderedKeys) {
  restoreOrder();
  const rank = new Map(orderedKeys.map((key, index) => [key, index]));
  const parents = new Set([...cardsByNode.keys()].map((node) => node.parentElement).filter(Boolean));

  for (const parent of parents) {
    saved.set(parent, {
      display: parent.style.display,
      flexDirection: parent.style.flexDirection,
      orders: new Map(),
    });
    parent.style.display = 'flex';
    parent.style.flexDirection = 'column';
    [...parent.children].forEach((child, index) => {
      const state = saved.get(parent);
      state.orders.set(child, child.style.order);
      const key = cardsByNode.get(child);
      child.style.order = String(rank.has(key) ? rank.get(key) : 100000 + index);
    });
  }
}

/** Hides the given cards by display:none. Only the card's own style is changed, so the page layout stays as it was. */
function applyVisibility(cardsByNode, hiddenKeys) {
  for (const [node, key] of cardsByNode) {
    if (!hiddenKeys.has(key) || hiddenCards.has(node)) continue;
    hiddenCards.set(node, node.style.display);
    node.style.display = 'none';
  }
}

/** Undoes applyOrder and the hiding from applyVisibility. Safe to call when nothing is changed. */
export function restoreOrder() {
  for (const [parent, state] of saved) {
    parent.style.display = state.display;
    parent.style.flexDirection = state.flexDirection;
    for (const [child, order] of state.orders) child.style.order = order;
  }
  saved.clear();
  for (const [node, display] of hiddenCards) node.style.display = display;
  hiddenCards.clear();
}

/**
 * Scores every card on a results page, optionally sorts the page by score, and optionally hides cards that fail the filter.
 * @param {{sort?: boolean, filter?: {minScore?: number, hideApplied?: boolean, appliedUrls?: string[]}}} options
 * @returns {{site: string, listings: object[], sorted: boolean, hidden: number} | null} null when this page has no results.
 */
export function rankPage(location, doc, profile, { sort = false, filter = {} }) {
  const found = findResults(location, doc);
  if (!found) return null;

  const cards = found.nodes.map((node, index) => {
    const card = found.site.read(node, index);
    return { node, card, score: profile ? scoreCard(profile, card) : null };
  });

  const listings = cards.map(({ card, score }, index) => ({
    index,
    key: card.key,
    title: card.title,
    company: card.company,
    location: card.location,
    salary: card.salary,
    url: card.url,
    score: score?.score ?? null,
    label: score?.label ?? '',
    matched: score?.matched ?? [],
    missing: score?.missing ?? [],
  }));

  const hiddenKeys = hiddenListingKeys(listings, filter);
  for (const item of listings) item.filtered = hiddenKeys.has(item.key);

  const ranked = rankOrder(listings);
  const cardsByNode = new Map(cards.map(({ node, card }) => [node, card.key]));
  if (sort) applyOrder(cardsByNode, ranked.filter((item) => item.score !== null).map((item) => item.key));
  else restoreOrder();
  applyVisibility(cardsByNode, hiddenKeys);

  return { site: found.site.name, listings: ranked, sorted: sort, hidden: hiddenKeys.size };
}

