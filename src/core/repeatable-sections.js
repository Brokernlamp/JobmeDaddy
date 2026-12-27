/**
 * Detects safe "Add Experience / Add Education / Add Another" buttons so the
 * autofill agent can expand repeatable resume sections on the current page.
 */

const BLOCKED_BUTTON_RE = /\b(submit|apply|send|finish|complete|confirm|next|continue|proceed|save|delete|remove|cancel|close)\b/i;
const ADD_EXPERIENCE_RE = /\b(add|another|\+)\s*(work\s*)?(experience|employment|job|position|role|career)\b/i;
const ADD_EDUCATION_RE = /\b(add|another|\+)\s*(education|school|degree|university|college|academic)\b/i;
const ADD_GENERIC_RE = /^(add(\s+another)?|\+\s*add(\s+another)?)$/i;

export function classifyAddSectionButton(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > 60) return null;
  if (BLOCKED_BUTTON_RE.test(clean)) return null;
  if (ADD_EXPERIENCE_RE.test(clean)) return 'experience';
  if (ADD_EDUCATION_RE.test(clean)) return 'education';
  if (ADD_GENERIC_RE.test(clean)) return 'generic';
  return null;
}
