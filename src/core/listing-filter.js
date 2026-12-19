// Decides which job cards on a search results page the filter hides. Pure functions, so they run under Node tests.
// Unscored cards are never hidden by a score rule, because we have no score to judge them by.

export const DEFAULT_LISTING_FILTER = {
  minScore: 0,
  hideApplied: false,
  workMode: 'all',
  salaryOnly: false,
  maxMissingSkills: null,
  includeKeywords: '',
  excludeKeywords: '',
};

/** Drops query string, hash, and trailing slash, so the same job matches across the search page and the applied list. */
export function normalizeUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return '';
  }
}

function parseKeywords(raw) {
  return String(raw || '')
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function cardText(item) {
  return [
    item.title,
    item.company,
    item.location,
    item.salary,
    item.snippet,
    ...(Array.isArray(item.tags) ? item.tags : []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function hasDisclosedSalary(salary) {
  const clean = String(salary || '').trim().toLowerCase();
  return Boolean(clean) && !/not\s+disclosed|undisclosed|na|n\/a/.test(clean);
}

function matchesWorkMode(item, workMode) {
  if (!workMode || workMode === 'all') return true;
  const hay = `${item.location || ''} ${item.title || ''} ${item.snippet || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
  const isRemote = /\b(remote|work from home|wfh)\b/.test(hay);
  const isHybrid = /\bhybrid\b/.test(hay);
  if (workMode === 'remote') return isRemote;
  if (workMode === 'hybrid') return isHybrid;
  if (workMode === 'onsite') return !isRemote && !isHybrid;
  return true;
}

/**
 * @param {object[]} listings
 * @param {object} filter
 * @returns {Set<string>} keys of the cards to hide
 */
export function hiddenListingKeys(listings, filter = {}) {
  const {
    minScore = 0,
    hideApplied = false,
    workMode = 'all',
    salaryOnly = false,
    maxMissingSkills = null,
    includeKeywords = '',
    excludeKeywords = '',
    appliedUrls = [],
  } = filter || {};

  const applied = new Set(appliedUrls.map(normalizeUrl).filter(Boolean));
  const includes = parseKeywords(includeKeywords);
  const excludes = parseKeywords(excludeKeywords);
  const hidden = new Set();

  for (const item of listings) {
    const belowMinimum = minScore > 0 && item.score !== null && item.score < minScore;
    const alreadyApplied = hideApplied && applied.has(normalizeUrl(item.url));
    const wrongMode = !matchesWorkMode(item, workMode);
    const missingSalary = salaryOnly && !hasDisclosedSalary(item.salary);
    const tooManyMissing =
      maxMissingSkills !== null &&
      maxMissingSkills !== undefined &&
      item.score !== null &&
      Array.isArray(item.missing) &&
      item.missing.length > maxMissingSkills;

    const hay = includes.length > 0 || excludes.length > 0 ? cardText(item) : '';
    const lacksInclude = includes.length > 0 && !includes.some((kw) => hay.includes(kw));
    const hitsExclude = excludes.length > 0 && excludes.some((kw) => hay.includes(kw));

    if (belowMinimum || alreadyApplied || wrongMode || missingSalary || tooManyMissing || lacksInclude || hitsExclude) {
      hidden.add(item.key);
    }
  }
  return hidden;
}

/** Whether any filter option is switched on. */
export function isFilterActive(filter) {
  if (!filter) return false;
  return (
    (Number(filter.minScore) || 0) > 0 ||
    Boolean(filter.hideApplied) ||
    (filter.workMode && filter.workMode !== 'all') ||
    Boolean(filter.salaryOnly) ||
    (filter.maxMissingSkills !== null && filter.maxMissingSkills !== undefined && filter.maxMissingSkills !== '') ||
    Boolean(String(filter.includeKeywords || '').trim()) ||
    Boolean(String(filter.excludeKeywords || '').trim())
  );
}
