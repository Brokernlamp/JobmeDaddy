// Pure logic for learned form answers: fingerprints, match strength, capture rules, and list updates.
// No DOM or chrome access, so it runs under Node tests.
import { intentOf } from './intent.js';

export const MAX_LEARNED_LENGTH = 4000;
/** Custom drag type for a saved memory. Only the panel sets it and only page drop targets read it. */
export const LEARNED_DRAG_TYPE = 'application/x-jobmedaddy-memory';
const MAX_LABEL_LENGTH = 120;

/** Lowercases and keeps letters and digits, so "LinkedIn URL *" and "linkedin url" compare equal. */
export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\b(optional|required)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// Numeric indexes are dropped so "answers[3]" and "answers[7]" compare equal.
function nameKey(name) {
  return normalizeText(name).split(' ').filter((token) => token && !/^\d+$/.test(token)).join(' ');
}

/**
 * @param {{label?: string, name?: string, id?: string, tag?: string, context?: string}} field
 * @returns {{labelKey: string, nameKey: string, contextKey: string, kind: 'text' | 'textarea'}}
 */
export function buildFingerprint({ label = '', name = '', id = '', tag = 'input', context = '' }) {
  const contextNorm = normalizeText(context);
  return {
    labelKey: normalizeText(label),
    nameKey: nameKey(name || id),
    contextKey: contextNorm ? hash(contextNorm) : '',
    kind: tag === 'textarea' ? 'textarea' : 'text',
  };
}

/**
 * How well a stored entry matches a field. 0 means no match.
 * Labels decide when both sides have one. The field name is only used when neither side has a label.
 * 3 = same label and same surrounding context, 2 = same label,
 * 1 = same intent with different wording (e.g. "Introduction" vs "Tell me about yourself"), or same name without labels.
 */
export function matchStrength(entry, fingerprint) {
  if (entry.kind !== fingerprint.kind) return 0;
  if (fingerprint.labelKey && entry.labelKey) {
    if (entry.labelKey === fingerprint.labelKey) {
      return entry.contextKey && entry.contextKey === fingerprint.contextKey ? 3 : 2;
    }
    const intent = intentOf(entry.labelKey);
    return intent && intent === intentOf(fingerprint.labelKey) ? 1 : 0;
  }
  if (!fingerprint.labelKey && !entry.labelKey && fingerprint.nameKey && entry.nameKey === fingerprint.nameKey) return 1;
  return 0;
}

/** Returns the best confirmed entry for a field, or null. Unconfirmed entries are never returned. */
export function findLearnedValue(list, fingerprint) {
  let best = null;
  let bestScore = 0;
  for (const entry of list) {
    if (!entry.confirmed) continue;
    const score = matchStrength(entry, fingerprint);
    if (score === 0) continue;
    if (score > bestScore || (score === bestScore && entry.confidence > best.confidence)) {
      best = entry;
      bestScore = score;
    }
  }
  return best;
}

export function cleanValue(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim();
}

function cleanLabel(label) {
  return String(label || '').replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL_LENGTH);
}

/**
 * Decides whether a user edit should become a learned answer.
 * Captures (a) a value typed into a field that was blank, or (b) a user overwrite of a value the extension wrote.
 * Sensitive fields (`skip`) and resume uploads are never captured.
 * @param {{before: string | null, after: string, filledValue?: string, decisionKind: string | null}} change
 *   `before` is null when the field value at focus time is unknown.
 */
export function shouldCapture({ before, after, filledValue, decisionKind }) {
  if (before === null || before === undefined) return false;
  if (decisionKind === 'skip' || decisionKind === 'resume') return false;
  const value = cleanValue(after);
  if (!value || value.length > MAX_LEARNED_LENGTH) return false;
  if (value === cleanValue(before)) return false;
  if (cleanValue(before) === '') return true;
  return filledValue !== undefined && before === filledValue;
}

/**
 * Adds a captured value, or updates the entry that matches its fingerprint.
 * New entries start unconfirmed. A changed value on an existing entry also resets it to unconfirmed,
 * so a correction is reviewed before it is used for autofill.
 * @returns {{list: object[], entry: object}}
 */
export function upsertLearned(list, { fingerprint, value, label, site, id, now }) {
  const text = cleanValue(value);
  let best = null;
  let bestScore = 0;
  for (const entry of list) {
    const score = matchStrength(entry, fingerprint);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }

  if (!best) {
    const entry = {
      id,
      ...fingerprint,
      label: cleanLabel(label),
      value: text,
      sites: [site],
      seenCount: 1,
      usageCount: 0,
      confidence: 0.5,
      confirmed: false,
      createdAt: now,
      updatedAt: now,
      lastUsedAt: null,
    };
    return { list: [...list, entry], entry };
  }

  const same = best.value === text;
  const entry = {
    ...best,
    contextKey: fingerprint.contextKey || best.contextKey,
    label: cleanLabel(label) || best.label,
    value: text,
    sites: best.sites.includes(site) ? best.sites : [...best.sites, site],
    seenCount: same ? best.seenCount + 1 : 1,
    confidence: same ? Math.min(1, best.confidence + 0.1) : 0.5,
    confirmed: same ? best.confirmed : false,
    updatedAt: now,
  };
  return { list: list.map((existing) => (existing === best ? entry : existing)), entry };
}

/** Marks an entry as reviewed. Only confirmed entries are auto-filled. */
export function confirmEntry(list, id, now) {
  return list.map((entry) => (entry.id === id ? { ...entry, confirmed: true, updatedAt: now } : entry));
}

/** Replaces an entry's value with the user's edit. Editing counts as a review, so the entry is confirmed. */
export function editEntry(list, id, value, now) {
  const text = cleanValue(value);
  if (!text) throw new Error('A learned answer cannot be empty.');
  if (text.length > MAX_LEARNED_LENGTH) throw new Error(`A learned answer can be at most ${MAX_LEARNED_LENGTH} characters.`);
  return list.map((entry) => (entry.id === id ? { ...entry, value: text, confirmed: true, updatedAt: now } : entry));
}

export function removeEntry(list, id) {
  return list.filter((entry) => entry.id !== id);
}

export function markUsed(list, ids, now) {
  const used = new Set(ids);
  return list.map((entry) => (used.has(entry.id) ? { ...entry, usageCount: entry.usageCount + 1, lastUsedAt: now } : entry));
}
