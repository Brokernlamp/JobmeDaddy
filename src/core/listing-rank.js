// Quick match scores for job cards on search results pages. Pure functions, no DOM, so they run under Node tests.
// Card text is shorter than a full posting, so these scores are a quick guide. The detail page score is the accurate one.
import { parseJobText } from './job-text.js';
import { scoreMatch } from './matching.js';

/** Years from card text such as "3-5 Yrs" or "5+ years". Uses the largest figure, or null. */
export function experienceYears(text) {
  const numbers = [];
  const re = /(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|yrs?)\b/gi;
  for (const match of String(text || '').matchAll(re)) {
    numbers.push(Number(match[1]));
    if (match[2]) numbers.push(Number(match[2]));
  }
  return numbers.length ? Math.max(...numbers) : null;
}

/** Converts a card read from a results page into the job shape that scoreMatch expects. */
export function cardToJob(card) {
  const parsed = parseJobText(card.snippet || '');
  return {
    title: card.title || '',
    company: card.company || '',
    description: card.snippet || '',
    // Naukri shows skill tags on each card. They are the cleanest skill list we get from a listing.
    requirements: [...(card.tags || []), ...parsed.requirements],
    niceToHave: parsed.niceToHave,
    responsibilities: parsed.responsibilities,
    yearsRequired: experienceYears(card.experience || card.snippet) ?? parsed.yearsRequired,
    salary: card.salary || parsed.salary,
  };
}

/** Quick score for one card, or null when the card has no usable text (scoring it would only show 0). */
export function scoreCard(profile, card) {
  if (!card.title && !card.snippet && !(card.tags || []).length) return null;
  const result = scoreMatch(profile, cardToJob(card));
  // With no recognised skill on the card, the score would only reflect title and years. That would rank generic cards too high, so leave them unscored.
  if (result.breakdown.skills.score === null) {
    return { score: null, label: 'Not enough detail on card', matched: [], missing: [] };
  }
  return {
    score: result.score,
    label: result.label,
    matched: result.breakdown.skills.matched,
    missing: result.breakdown.skills.missing,
  };
}

/**
 * Sorts items by score, highest first. Items without a score go last. Ties keep page order.
 * @param {{key: string, score: number|null}[]} items
 * @returns {typeof items}
 */
export function rankOrder(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const left = a.item.score;
      const right = b.item.score;
      if (left == null && right == null) return a.index - b.index;
      if (left == null) return 1;
      if (right == null) return -1;
      return right - left || a.index - b.index;
    })
    .map(({ item }) => item);
}
