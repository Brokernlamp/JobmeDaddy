// DOM helpers shared by autofill and learning. Read-only: nothing here writes to the page.
import { isPlaceholderOption } from '../core/options.js';

// Checkboxes and radios are handled as groups in dom-fill.js, so they are not "usable" fields here.
const IGNORED_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'password', 'checkbox', 'radio', 'search']);

export function isUsable(el) {
  if (el.disabled || el.readOnly) return false;
  const type = String(el.type || '').toLowerCase();
  // ATS pages often hide the real file input behind a styled button, so file inputs skip the visibility check.
  if (type === 'file') return true;
  if (el.getClientRects().length === 0) return false;
  return !IGNORED_TYPES.has(type);
}

// Chatbot drawers (for example Naukri's apply chat) are recognised by a "chat" class or id on an ancestor.
const CHAT_HOOK = '[class*="chat" i], [id*="chat" i]';

/** The outermost chat container around a node, or null when the node is not inside a chat. */
export function chatScope(el) {
  let scope = null;
  for (let node = el; node && node !== el.ownerDocument.body; node = node.parentElement) {
    if (node.matches(CHAT_HOOK)) scope = node;
  }
  return scope;
}

export function isChatField(el) {
  return chatScope(el) !== null;
}

export function isCombobox(el) {
  return el.getAttribute('role') === 'combobox' && el.tagName === 'INPUT';
}

/** The committed choice of a react-select style combobox. Its input is empty once an option is picked. */
function comboboxCommitted(el) {
  const root = el.closest('[class*="container"]');
  const shown = root?.querySelector('[class*="single-value"], [class*="singleValue"], [class*="singlevalue"]');
  return (shown?.textContent || '').trim();
}

export function hasValue(el) {
  if (el.type === 'file') return el.files && el.files.length > 0;
  if (el.tagName === 'SELECT') {
    const chosen = el.selectedOptions[0];
    return Boolean(chosen) && !isPlaceholderOption({ text: chosen.text, value: chosen.value });
  }
  if (isCombobox(el) && comboboxCommitted(el)) return true;
  return String(el.value || '').trim() !== '';
}

/** Text the user sees for a control's current value. Selects report the option text, which is what learned answers store. */
export function readValue(el) {
  if (el.tagName !== 'SELECT') return el.value;
  const chosen = el.selectedOptions[0];
  return chosen && chosen.value !== '' ? chosen.text : '';
}

/** First non-empty line of a block, cut to a short length. Used as a fallback question text. */
function firstLine(text) {
  return String(text || '').split('\n').map((line) => line.trim()).find(Boolean)?.slice(0, 120) || '';
}

/** True when the control is marked required in any common way (attribute, aria, or a trailing asterisk). */
export function isRequired(el, rawLabel = '') {
  return el.required || el.getAttribute('aria-required') === 'true' || /\*\s*$/.test(rawLabel);
}

/** Question text for a radio or checkbox group: its legend, aria label, or the first line of its block. */
export function groupQuestion(el, doc) {
  const group = el.closest('fieldset, [role="radiogroup"], [role="group"]');
  const legend = group?.querySelector('legend')?.innerText;
  if (legend) return legend.replace(/\s+/g, ' ').trim();
  for (const id of (group?.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)) {
    const text = doc.getElementById(id)?.innerText;
    if (text) return text.replace(/\s+/g, ' ').trim();
  }
  return group?.getAttribute('aria-label') || firstLine(contextText(el));
}

/** Visible label text for a control: <label>, aria and placeholder. Does not include the field name. */
export function fieldLabel(el, doc) {
  const parts = [];
  if (el.labels) parts.push(...[...el.labels].map((label) => label.innerText));
  for (const id of (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)) {
    parts.push(doc.getElementById(id)?.innerText || '');
  }
  parts.push(el.getAttribute('aria-label') || '', el.getAttribute('placeholder') || '');
  const unique = [];
  for (const part of parts) {
    const clean = String(part || '').replace(/\s+/g, ' ').trim();
    if (clean && !unique.some((existing) => existing.toLowerCase() === clean.toLowerCase())) unique.push(clean);
  }
  return unique.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Everything autofill needs to classify a control: its visible label (or a fallback from the block around it),
 * its field name, and whether it is required. The field name is kept separate so it is only a fallback.
 */
export function describeField(el, doc) {
  const rawLabel = fieldLabel(el, doc);
  return {
    label: rawLabel || fallbackLabel(el),
    name: el.name || el.id || '',
    type: el.type,
    tag: el.tagName.toLowerCase(),
    autocomplete: el.autocomplete,
    required: isRequired(el, rawLabel),
    context: [
      contextText(el),
      ...(el.getAttribute?.('aria-describedby') || '').split(/\s+/).filter(Boolean).map((id) => doc.getElementById(id)?.innerText || ''),
    ].filter(Boolean).join(' ').slice(0, 500),
  };
}

/** Plain-text labels with no label element: the first line of the block, but only when the block holds this one control. */
function fallbackLabel(el) {
  const block = questionBlock(el);
  if (!block || block.querySelectorAll('input, select, textarea').length > 1) return '';
  return firstLine(block.innerText);
}

/** Text of the form block around a control. Used as a tie-breaker when two questions share a label. */
export function contextText(el) {
  return (questionBlock(el)?.innerText || '').slice(0, 300);
}

function questionBlock(el) {
  return el.closest('fieldset, li, [class*="field"], [class*="question"], [class*="form-group"]') || el.parentElement;
}

