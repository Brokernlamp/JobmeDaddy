// Search results pages (Naukri, Indeed): reads job cards, and sorts them by match with CSS order.
// Nodes are never moved or removed, so React-managed lists keep working. Restoring puts back the saved inline styles.
import { rankOrder, scoreCard } from '../core/listing-rank.js';
import { hiddenListingKeys, normalizeUrl } from '../core/listing-filter.js';
import { readJobJsonLd } from './generic.js';

const text = (node) => (node ? node.innerText || node.textContent || '' : '').trim();
const firstLine = (node) => text(node).split('\n')[0].trim();

const SITES = [
  {
    name: 'naukri',
    matches: (location) => /(^|\.)naukri\.com$/.test(location.hostname),
    cardNodes: (doc) => {
      const nodes = [...doc.querySelectorAll('.srp-jobtuple-wrapper, .cust-job-tuple, .jobTuple, article[data-job-id]')];
      return [...new Set(nodes)];
    },
    read(node, index) {
      const link = node.querySelector('a.title, a[href*="job-listings"]');
      const url = link?.href || '';
      return {
        key: url || node.getAttribute('data-job-id') || `naukri-${index}`,
        url,
        title: text(node.querySelector('a.title, .title, h2, h3')),
        company: firstLine(node.querySelector('.comp-name, a[class*="comp-name" i]')),
        experience: text(node.querySelector('.exp-wrap, .exp, [class*="exp" i]')),
        salary: text(node.querySelector('.sal-wrap, .sal, [class*="sal" i]')),
        location: text(node.querySelector('.loc-wrap, .loc, [class*="loc" i]')),
        snippet: text(node.querySelector('.job-desc, [class*="job-desc" i]')) || text(node),
        tags: [...node.querySelectorAll('.tag-li, [class*="tag-li" i], ul[class*="tags" i] li, .tags-gt li')].map(text).filter(Boolean),
      };
    },
  },
  {
    name: 'indeed',
    matches: (location) => /(^|\.)indeed\.[a-z.]+$/.test(location.hostname),
    // Each result is one <li> or table cell. Several anchors can point to the same card, so the cards are de-duplicated.
    cardNodes: (doc) => {
      const nodes = [
        ...doc.querySelectorAll('a[data-jk], a[href*="/viewjob"], a[href*="/rc/clk"], a[href*="/jobs/view/"]'),
      ]
        .map((anchor) => anchor.closest('li, td.resultContent, .job_seen_beacon, [class*="jobCard" i], [class*="card" i]'))
        .filter(Boolean);
      return [...new Set(nodes)];
    },
    read(node) {
      const anchor = node.querySelector('a[data-jk], a[href*="/viewjob"], a[href*="/rc/clk"], a[href*="/jobs/view/"]');
      return {
        key: anchor?.dataset.jk || anchor?.href || '',
        url: anchor?.href || '',
        title: firstLine(node.querySelector('h2.jobTitle, h2 a, h3.jobTitle, h2, [data-testid="jobTitle"], [id^="jobTitle"]')),
        company: firstLine(node.querySelector('[data-testid="company-name"], [data-testid="inlineHeader-companyName"], [data-company-name], .companyName')),
        experience: '',
        salary: firstLine(node.querySelector('[data-testid="attribute_snippet_testid"], [data-testid*="salary" i], [class*="salary-snippet" i], .salary-snippet-container')),
        location: firstLine(node.querySelector('[data-testid="text-location"], [data-testid="location"], .companyLocation')),
        snippet: text(node.querySelector('.job-snippet, [data-testid="jobDescriptionSnippet"], [data-testid="jobsnippet_footer"]')) || text(node),
        tags: [],
      };
    },
  },
  {
    name: 'glassdoor',
    matches: (location) => /(^|\.)glassdoor\.[a-z.]+$/.test(location.hostname),
    cardNodes: (doc) => {
      const listItems = [...doc.querySelectorAll('li')].filter((node) =>
        text(node).length >= 30 &&
        node.querySelector('a[href*="/job-listing"], a[href*="/partner/jobListing"]'),
      );
      if (listItems.length) return [...new Set(listItems)];
      const nodes = [
        ...doc.querySelectorAll(
          '[data-test="jobListing"], [data-test*="job-listing" i], [class*="JobCard" i], [class*="job-card" i], [class*="jobCard" i]',
        ),
      ].filter((node) => text(node).length >= 30);
      return [...new Set(nodes)];
    },
    read(node, index) {
      const anchor =
        node.querySelector('a[href*="/job-listing"], a[href*="/partner/jobListing"]') ||
        node.querySelector('a[href]');
      return {
        key: node.getAttribute('data-job-id') || anchor?.href || `glassdoor-${index}`,
        url: anchor?.href || '',
        title: firstLine(node.querySelector('[data-test="job-title"], [data-test="jobTitle"], h2, h3, a[href*="/job-listing"], a[href*="/partner/jobListing"]')),
        company: firstLine(node.querySelector('[data-test="employer-name"], [data-test="employerName"], [class*="EmployerProfile" i], [class*="employer" i], a[href*="/Overview/"]')),
        experience: '',
        salary: firstLine(node.querySelector('[data-test*="salary" i], [class*="salary" i]')),
        location: firstLine(node.querySelector('[data-test*="location" i], [class*="location" i]')),
        snippet: text(node.querySelector('[data-test*="description" i], [class*="jobDescription" i], [class*="description" i]')) || text(node),
        tags: [],
      };
    },
  },
  {
    name: 'linkedin-jobs',
    matches: (location) => /(^|\.)linkedin\.com$/.test(location.hostname) && /^\/jobs/i.test(location.pathname),
    cardNodes: (doc) => {
      const nodes = [
        ...doc.querySelectorAll('.jobs-search-results__list-item, .scaffold-layout__list-item[data-occludable-job-id], .job-card-container'),
      ];
      return [...new Set(nodes)];
    },
    read(node, index) {
      const anchor = node.querySelector('a.job-card-container__link, a[href*="/jobs/view/"]');
      return {
        key: node.getAttribute('data-occludable-job-id') || anchor?.href || `li-job-${index}`,
        url: anchor?.href || '',
        title: firstLine(node.querySelector('.job-card-list__title, .artdeco-entity-lockup__title, a.job-card-container__link')),
        company: firstLine(node.querySelector('.job-card-container__primary-description, .artdeco-entity-lockup__subtitle')),
        experience: '',
        salary: '',
        location: firstLine(node.querySelector('.job-card-container__metadata-item, .artdeco-entity-lockup__caption')),
        snippet: text(node),
        tags: [],
      };
    },
  },
  {
    name: 'generic-cards',
    matches: (location) => !/(^|\.)linkedin\.com$/.test(location.hostname) || !/^\/search\/results\/content/i.test(location.pathname),
    cardNodes: (doc) => {
      const nodes = [
        ...doc.querySelectorAll('[data-job-id], [class*="job-card" i], [class*="jobCard" i], [class*="job-listing" i], [class*="posting-card" i]'),
      ].filter((el) => !el.closest('jobmedaddy-panel') && text(el).length >= 30);
      const unique = [...new Set(nodes)];
      return unique.length >= 2 ? unique : [];
    },
    read(node, index) {
      const anchor = node.querySelector('a[href]');
      return {
        key: node.getAttribute('data-job-id') || anchor?.href || `card-${index}`,
        url: anchor?.href || '',
        title: firstLine(node.querySelector('h1, h2, h3, a[href]')) || firstLine(node),
        company: '',
        experience: '',
        salary: '',
        location: '',
        snippet: text(node),
        tags: [],
      };
    },
  },
];

/** Removes nested matches so one job card receives only one badge bar. */
export function outermostListingNodes(nodes) {
  const unique = [...new Set(nodes)];
  return unique.filter((node) =>
    !unique.some((other) =>
      other !== node &&
      typeof other.contains === 'function' &&
      other.contains(node),
    ),
  );
}

// Saved inline styles per parent, so restoring the page order is exact.
const saved = new Map();
// Saved display value per hidden card.
const hiddenCards = new Map();

/** Finds the results on this page. Returns null when this is not a supported results page. */
function findResults(location, doc) {
  const site = SITES.find((candidate) => candidate.matches(location));
  if (!site) return null;
  const nodes = outermostListingNodes(site.cardNodes(doc));
  if (nodes.length === 0) return null;
  return { site, nodes };
}

// A schema.org JobPosting marks a single posting, so the generic card heuristic must not call it a results page.
export function isListingPage(location, doc) {
  const found = findResults(location, doc);
  if (!found) return false;
  return found.site.name !== 'generic-cards' || readJobJsonLd(doc) === null;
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

function badgeColors(score, applied) {
  if (applied) return { bg: '#eef2ff', fg: '#3730a3', border: '#c7d2fe' };
  if (score === null) return { bg: '#f3f4f6', fg: '#4b5563', border: '#d1d5db' };
  if (score >= 80) return { bg: '#dcfce7', fg: '#166534', border: '#86efac' };
  if (score >= 60) return { bg: '#dbeafe', fg: '#1e40af', border: '#93c5fd' };
  if (score >= 40) return { bg: '#fef3c7', fg: '#92400e', border: '#fcd34d' };
  return { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5' };
}

function makePill(doc, label, colors) {
  const pill = doc.createElement('span');
  pill.style.cssText = [
    'display:inline-flex',
    'align-items:center',
    'padding:2px 8px',
    'border-radius:999px',
    `background:${colors.bg}`,
    `color:${colors.fg}`,
    `border:1px solid ${colors.border}`,
    'font:600 11.5px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif',
  ].join(';');
  pill.textContent = label;
  return pill;
}

function renderCardBadge(node, { skillsScore = null, experience = null, applied = false }) {
  const doc = node.ownerDocument;
  let bar = node.querySelector(':scope > [data-jmd-badge-bar="true"]');
  if (!bar) {
    bar = doc.createElement('div');
    bar.dataset.jmdBadgeBar = 'true';
    bar.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 0 6px 0;padding:0;';
    node.prepend(bar);
  }

  const skillsPill = makePill(
    doc,
    skillsScore !== null ? `Skills: ${skillsScore}%` : 'Skills: —',
    badgeColors(skillsScore, false),
  );
  const experiencePill =
    experience === 'match'
      ? makePill(doc, '✓ Experience', badgeColors(80, false))
      : experience === 'mismatch'
        ? makePill(doc, '✕ Experience', badgeColors(0, false))
        : makePill(doc, 'Experience —', badgeColors(null, false));
  const children = [skillsPill, experiencePill];
  if (applied) {
    children.push(makePill(doc, 'Applied', badgeColors(null, true)));
  }
  bar.replaceChildren(...children);
}

/**
 * Scores and injects 2 match pills (`Skills` and `Experience`, shown as ✓ or ✕) directly on top of every job card.
 */
export function badgePage(location, doc, profile, appliedUrls = []) {
  const found = findResults(location, doc);
  if (!found || !profile) return 0;
  const applied = new Set(appliedUrls.map(normalizeUrl).filter(Boolean));
  let count = 0;
  for (let i = 0; i < found.nodes.length; i++) {
    const node = found.nodes[i];
    const card = found.site.read(node, i);
    const result = scoreCard(profile, card);
    const isApplied = applied.has(normalizeUrl(card.url));
    renderCardBadge(node, {
      skillsScore: result?.skillsScore ?? null,
      experience: result?.experience ?? null,
      applied: isApplied,
    });
    count++;
  }
  return count;
}

/**
 * Scores every card on a results page, optionally sorts the page by score, and optionally hides cards that fail the filter.
 * @param {{sort?: boolean, filter?: object}} options
 * @returns {{site: string, listings: object[], sorted: boolean, hidden: number} | null} null when this page has no results.
 */
export function rankPage(location, doc, profile, { sort = false, filter = {} }) {
  const found = findResults(location, doc);
  if (!found) return null;

  const appliedSet = new Set((filter?.appliedUrls || []).map(normalizeUrl).filter(Boolean));
  const cards = found.nodes.map((node, index) => {
    const card = found.site.read(node, index);
    const score = profile ? scoreCard(profile, card) : null;
    if (profile) {
      renderCardBadge(node, {
        skillsScore: score?.skillsScore ?? null,
        experience: score?.experience ?? null,
        applied: appliedSet.has(normalizeUrl(card.url)),
      });
    }
    return { node, card, score };
  });

  const listings = cards.map(({ card, score }, index) => ({
    index,
    key: card.key,
    title: card.title,
    company: card.company,
    location: card.location,
    salary: card.salary,
    snippet: card.snippet,
    tags: card.tags,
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

