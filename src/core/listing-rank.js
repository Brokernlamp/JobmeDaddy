// Quick match scores for job cards on search results pages. Pure functions, no DOM, so they run under Node tests.
// Card text is shorter than a full posting, so these scores are a quick guide. The detail page score is the accurate one.
import { parseJobText } from './job-text.js';
import { scoreMatch } from './matching.js';
import { extractSkills } from './skills.js';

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

/**
 * Required experience range from card text: "3-5 Yrs" → {min: 3, max: 5}, "10+ Yrs" → {min: 10, max: null}.
 * A single figure such as "5 Yrs" is read as a minimum. Returns null when the text has no years.
 */
export function experienceRange(text) {
  const match = String(text || '').match(/(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?(\+)?\s*(?:years?|yrs?)\b/i);
  if (!match) return null;
  const min = Number(match[1]);
  if (match[2]) return { min, max: Number(match[2]) };
  return { min, max: null };
}

/**
 * Whether the user's years fall inside the card's required range.
 * @returns {'match' | 'mismatch' | null} null when either the card or the resume has no years to compare.
 */
export function experienceCheck(profile, card) {
  const years = profile?.yearsOfExperience;
  const range = experienceRange(card.experience || card.snippet);
  if (years == null || !range) return null;
  const inRange = years >= range.min && (range.max === null || years <= range.max);
  return inRange ? 'match' : 'mismatch';
}

/** Converts a card read from a results page into the job shape that scoreMatch expects. */
export function cardToJob(card) {
  const snippetText = card.snippet || '';
  const combinedText = `${card.title || ''}\n${snippetText}`.trim();
  const parsed = parseJobText(snippetText);
  const inlineSkills = extractSkills(combinedText);
  const requirements = [...new Set([...(card.tags || []), ...parsed.requirements, ...inlineSkills])];
  return {
    title: card.title || '',
    company: card.company || '',
    description: combinedText,
    // Naukri shows skill tags on each card; we also extract recognized skills from title/snippet.
    keySkills: card.tags || [],
    requirements,
    niceToHave: parsed.niceToHave,
    responsibilities: parsed.responsibilities,
    yearsRequired: experienceYears(card.experience || card.snippet) ?? parsed.yearsRequired,
    salary: card.salary || parsed.salary,
  };
}

export function combineRelevancy(expScore, titleScore) {
  if (titleScore !== null && expScore !== null) {
    return Math.round(expScore * 0.625 + titleScore * 0.375);
  }
  if (titleScore !== null) return titleScore;
  if (expScore !== null) return expScore;
  return null;
}

/** Quick score for one card, or null when the card has no usable text (scoring it would only show 0). */
export function scoreCard(profile, card) {
  if (!card.title && !card.snippet && !(card.tags || []).length) return null;
  const result = scoreMatch(profile, cardToJob(card));
  const skillsScore = result.breakdown.skills.score;
  const relevancyScore = combineRelevancy(result.breakdown.experience.score, result.breakdown.title.score);
  const experience = experienceCheck(profile, card);

  if (skillsScore === null) {
    return {
      score: null,
      skillsScore: null,
      experience,
      roleScore: relevancyScore,
      label: 'Role match',
      matched: [],
      missing: [],
    };
  }
  return {
    score: result.score,
    skillsScore,
    experience,
    roleScore: result.score,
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
