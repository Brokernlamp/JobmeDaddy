// Picks the dropdown option that best matches a wanted answer. Pure logic, no DOM access.
import fuzzysort from 'fuzzysort';

const PLACEHOLDER_RE = /^(select|choose|please|--|-|none selected)/i;
export const MATCH_CONFIDENCE_THRESHOLD = 0.75;

export function normalizeOption(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
}

/** Placeholder options such as "Select..." are never a real answer. */
export function isPlaceholderOption(option) {
  if (!option) return true;
  const text = normalizeOption(option.text);
  return !text || PLACEHOLDER_RE.test(text);
}

function extractUsableOptions(options) {
  return options
    .map((option, index) => {
      if (option === null || option === undefined) return null;
      if (typeof option === 'string') {
        return { index, text: normalizeOption(option), value: '' };
      }
      if (typeof option !== 'object') {
        return { index, text: normalizeOption(option), value: '' };
      }
      const rawText =
        typeof option.text === 'string'
          ? option.text
          : typeof option.textContent === 'string'
            ? option.textContent
            : '';
      const rawValue =
        typeof option.value === 'string'
          ? option.value
          : typeof option.value === 'number'
            ? String(option.value)
            : typeof option.getAttribute === 'function'
              ? option.getAttribute('value') || option.getAttribute('data-value') || ''
              : '';
      return {
        index,
        text: normalizeOption(rawText),
        value: normalizeOption(rawValue),
      };
    })
    .filter(Boolean)
    .filter((option) => option.text || option.value)
    .filter((option) => option.value || !isPlaceholderOption({ text: option.text }));
}

/**
 * Matches a wanted value against options and returns `{ index, score, confidence }`.
 * Order: exact text or value (1.0), word-boundary containment (0.75-0.95),
 * then `fuzzysort` fuzzy matching gated by `threshold` (default 0.6).
 */
// Education wording differs between sites ("B.Tech", "Bachelor's Degree", "Undergraduate"), so both sides map to one level.
const EDUCATION_LEVELS = [
  ['doctorate', /\b(phd|ph d|doctorate|doctoral)\b/],
  ['master', /\b(masters?|m ?tech|mtech|mba|m ?sc|msc|m ?s|m ?eng)\b/],
  ['bachelor', /\b(bachelors?|b ?tech|btech|b ?sc|bsc|b ?s|b ?e|b ?eng|bba|b ?com|bcom|undergraduate)\b/],
  ['associate', /\b(associate|diploma)\b/],
  ['high school', /\b(high school|secondary school|hsc|ssc|matric)\b/],
];

export function educationLevel(text) {
  const normalized = String(text || '').toLowerCase().replace(/[.']/g, ' ').replace(/\s+/g, ' ').trim();
  const found = EDUCATION_LEVELS.find(([, pattern]) => pattern.test(normalized));
  return found ? found[0] : '';
}

export function matchOptionWithConfidence(options, wanted, { threshold = MATCH_CONFIDENCE_THRESHOLD } = {}) {
  const want = normalizeOption(wanted);
  if (!want || !Array.isArray(options)) return { index: -1, score: 0, confidence: 'none' };

  const usable = extractUsableOptions(options);
  if (!usable.length) return { index: -1, score: 0, confidence: 'none' };

  const exact = usable.find((option) => option.text === want || (option.value && option.value === want));
  if (exact) return { index: exact.index, score: 1, confidence: 'high' };

  let bestContain = -1;
  let bestRatio = 0;
  for (const option of usable) {
    if (!option.text) continue;
    const shorter = Math.min(option.text.length, want.length);
    const containsAtBoundary = (longer, shorterText) => {
      let from = 0;
      while ((from = longer.indexOf(shorterText, from)) >= 0) {
        const before = from === 0 ? ' ' : longer[from - 1];
        const afterIndex = from + shorterText.length;
        const after = afterIndex >= longer.length ? ' ' : longer[afterIndex];
        if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
        from += 1;
      }
      return false;
    };
    const contains =
      containsAtBoundary(option.text, want) ||
      containsAtBoundary(want, option.text);
    if (!contains || shorter < 3) continue;
    const ratio = shorter / Math.max(option.text.length, want.length);
    if (ratio > bestRatio) {
      bestContain = option.index;
      bestRatio = ratio;
    }
  }
  if (bestContain >= 0) {
    const score = Math.min(0.95, 0.75 + bestRatio * 0.2);
    return { index: bestContain, score, confidence: score >= 0.85 ? 'high' : 'medium' };
  }

  const wantLevel = educationLevel(want);
  if (wantLevel) {
    const levelMatch = usable.find((option) => educationLevel(option.text) === wantLevel);
    if (levelMatch) return { index: levelMatch.index, score: 0.8, confidence: 'medium' };
  }

  if (want.length < 3) return { index: -1, score: 0, confidence: 'low' };
  const fuzzyResults = fuzzysort.go(want, usable, { key: 'text', limit: 1 });
  const top = fuzzyResults[0];
  if (!top) return { index: -1, score: 0, confidence: 'none' };
  // Reject mid-word prefix/substring hits (e.g. "india" inside "indiana") that already failed boundary containment.
  if (top.obj.text.includes(want) && top.obj.text !== want) {
    return { index: -1, score: 0, confidence: 'low' };
  }
  const score = Math.max(0, Math.min(1, Number(top.score) || 0));
  if (score < threshold) {
    return { index: -1, score, confidence: 'low' };
  }
  return {
    index: top.obj.index,
    score,
    confidence: score >= 0.85 ? 'high' : 'medium',
  };
}

/**
 * Returns the index of the best option, or -1 when nothing is a safe match.
 * @param {{text: string, value?: string}[]} options
 * @param {string} wanted
 */
export function matchOption(options, wanted) {
  return matchOptionWithConfidence(options, wanted).index;
}
