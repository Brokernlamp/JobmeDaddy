// Learns answers the user types into application fields. Only trusted (user) events count,
// so the extension's own fills are never stored as learned answers.
import { classifyField } from '../core/field-rules.js';
import { buildFingerprint, shouldCapture } from '../core/learned.js';
import { confirmLearned, recordLearnedValue } from '../shared/learned-store.js';
import { contextText, describeField, fieldLabel, isChatField, isCombobox, isUsable, readValue } from './field-dom.js';

const valueAtFocus = new WeakMap();
const valueFromExtension = new WeakMap();

/** Matches Next/Continue-style buttons and never Submit, Apply, Send or Finish. */
export function isSafeNextButtonText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!clean) return false;
  if (/^(submit|apply|send|send application|finish|complete application|confirm application)\b/.test(clean)) return false;
  return /\b(next|continue|proceed|save and continue|save & continue|next step|continue to)\b/.test(clean);
}

/**
 * Saves and confirms every answer on the current page, so Next/Continue learns without a Memory-tab review.
 * Fields the profile or AI decided to skip, or that hold no value, are not saved.
 */
export async function saveAnswersOnNext(doc = document) {
  const controls = [...doc.querySelectorAll('input, textarea, select')];
  for (const el of controls) {
    if (!isLearnable(el)) continue;
    const value = String(readValue(el) ?? '').trim();
    if (!value) continue;
    const description = describeField(el, doc);
    const decision = classifyField(description);
    if (decision?.kind === 'skip' || decision?.kind === 'resume') continue;
    const fingerprint = fieldFingerprint(el);
    if (!fingerprint.labelKey && !fingerprint.nameKey) continue;
    try {
      const entry = await recordLearnedValue({ fingerprint, value, label: fieldLabel(el, doc) || description.label, site: location.hostname });
      if (entry?.id) await confirmLearned(entry.id);
    } catch (error) {
      console.warn('JobMeDaddy: could not save an answer on Next.', error);
    }
  }
}

function onNextClick(event) {
  if (!event.isTrusted) return;
  const button = event.target?.closest?.('button, a, [role="button"], input[type="submit"], input[type="button"]');
  if (!button) return;
  const text = button.innerText || button.textContent || button.value || '';
  if (isSafeNextButtonText(text)) saveAnswersOnNext(document);
}

/** Called by the autofill engine so a later user edit of that value can be detected. */
export function markFilled(el, value) {
  valueFromExtension.set(el, value);
}

/** Text inputs, textareas and selects. Comboboxes are skipped: their committed value is not in the input. Chat boxes are never learned. */
export function isLearnable(el) {
  const text = el.tagName === 'INPUT' ? el.type !== 'file' && !isCombobox(el) : el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
  return text && isUsable(el) && !isChatField(el);
}

/** Builds the fingerprint used both to store a captured answer and to look one up during autofill. */
export function fieldFingerprint(el) {
  const doc = el.ownerDocument;
  return buildFingerprint({
    label: describeField(el, doc).label,
    name: el.name,
    id: el.id,
    tag: el.tagName.toLowerCase(),
    context: contextText(el),
  });
}

function onFocus(event) {
  const el = event.target;
  if (isLearnable(el)) valueAtFocus.set(el, readValue(el));
}

async function onChange(event) {
  if (!event.isTrusted) return;
  const el = event.target;
  if (!isLearnable(el) || !valueAtFocus.has(el)) return;

  const before = valueAtFocus.get(el);
  const after = readValue(el);
  const filledValue = valueFromExtension.get(el);
  valueAtFocus.set(el, after);
  valueFromExtension.delete(el);

  const description = describeField(el, document);
  const decision = classifyField(description);
  if (!shouldCapture({ before, after, filledValue, decisionKind: decision?.kind ?? null })) return;

  const fingerprint = fieldFingerprint(el);
  if (!fingerprint.labelKey && !fingerprint.nameKey) return;

  await recordLearnedValue({ fingerprint, value: after, label: fieldLabel(el, document) || description.label, site: location.hostname }).catch((error) => {
    const message = String(error?.message || error || '');
    if (/chrome storage|reading ['"]?get|could not save/i.test(message)) {
      console.info('JobMeDaddy: learned field write could not use this iframe; it will use the background queue where available.');
    } else {
      console.warn('JobMeDaddy: could not save a learned field.', error);
    }
  });
}


export function startLearning() {
  document.addEventListener('focusin', onFocus, true);
  document.addEventListener('change', onChange, true);
  document.addEventListener('click', onNextClick, true);
}
