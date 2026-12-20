// Maps differently worded form questions to one shared intent, so a saved answer can fill a related question.
// Works on text from normalizeLabel or normalizeText (lowercase, no punctuation).

const INTENT_RULES = [
  {
    key: 'intro',
    re: /tell (me|us)( something)? about (yourself|you)|introduce yourself|self ?introduction|^introduction$|about yourself|describe yourself|who are you|brief intro/,
  },
];

/** Returns the intent key for a label, or '' when the label has no known intent. */
export function intentOf(text) {
  const clean = String(text || '').toLowerCase().trim();
  if (!clean) return '';
  return INTENT_RULES.find((rule) => rule.re.test(clean))?.key || '';
}
