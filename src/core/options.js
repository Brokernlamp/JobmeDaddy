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
  return option.value === '' || PLACEHOLDER_RE.test(normalizeOption(option.text));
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
  if (!want) return -1;

  const usable = options
    .map((option, index) => ({ index, text: normalizeOption(option.text), value: normalizeOption(option.value) }))
    .filter((option) => option.text || option.value);

  const exact = usable.find((option) => option.text === want || (option.value && option.value === want));
  if (exact) return exact.index;

  let best = -1;
  let bestRatio = 0;
  for (const option of usable) {
    if (!option.text) continue;
    const shorter = Math.min(option.text.length, want.length);
    const contains = option.text.includes(want) || want.includes(option.text);
    if (!contains || shorter < 3) continue;
    const ratio = shorter / Math.max(option.text.length, want.length);
    if (ratio > bestRatio) {
      best = option.index;
      bestRatio = ratio;
    }
  }
  return best;
}
