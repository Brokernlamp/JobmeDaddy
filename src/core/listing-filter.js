// Decides which job cards on a search results page the filter hides. Pure functions, so they run under Node tests.
// Unscored cards are never hidden by a score rule, because we have no score to judge them by.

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

/**
 * @param {{key: string, url: string, score: number|null}[]} listings
 * @param {{minScore?: number, hideApplied?: boolean, appliedUrls?: string[]}} filter
 * @returns {Set<string>} keys of the cards to hide
 */
export function hiddenListingKeys(listings, { minScore = 0, hideApplied = false, appliedUrls = [] } = {}) {
  const applied = new Set(appliedUrls.map(normalizeUrl).filter(Boolean));
  const hidden = new Set();
  for (const item of listings) {
    const belowMinimum = minScore > 0 && item.score !== null && item.score < minScore;
    const alreadyApplied = hideApplied && applied.has(normalizeUrl(item.url));
    if (belowMinimum || alreadyApplied) hidden.add(item.key);
  }
  return hidden;
}

/** Whether any filter option is switched on. */
export function isFilterActive(filter) {
  return !!filter && (filter.minScore > 0 || !!filter.hideApplied);
}
