// Picks the dropdown option that best matches a wanted answer. Pure logic, no DOM access.

const PLACEHOLDER_RE = /^(select|choose|please|--|-|none selected)/i;

export function normalizeOption(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
}

/** Placeholder options such as "Select..." are never a real answer. */
export function isPlaceholderOption(option) {
  if (!option) return true;
  const value = typeof option.value === 'string' ? option.value : String(option.value || '');
  return value === '' || PLACEHOLDER_RE.test(normalizeOption(option.text));
}

/**
 * Returns the index of the best option, or -1 when nothing is a safe match.
 * Order: exact text or value, then one text containing the other (the shorter side must be at least 3 characters).
 * When several contain the wanted text, the closest length wins.
 * @param {{text: string, value?: string}[]} options
 * @param {string} wanted
 */
export function matchOption(options, wanted) {
  const want = normalizeOption(wanted);
  if (!want || !Array.isArray(options)) return -1;

  const usable = options
    .map((option, index) => {
      if (option === null || option === undefined) return null;
      if (typeof option === 'string') {
        return {
          index,
          text: normalizeOption(option),
          value: '',
        };
      }
      if (typeof option !== 'object') {
        return {
          index,
          text: normalizeOption(option),
          value: '',
        };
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
    .filter((option) => option.text || option.value);

  const exact = usable.find((option) => option.text === want || (option.value && option.value === want));
  if (exact) return exact.index;

  let best = -1;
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
      best = option.index;
      bestRatio = ratio;
    }
  }
  return best;
}
