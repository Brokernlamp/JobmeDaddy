// DOM helpers shared by autofill and learning. Read-only: nothing here writes to the page.
import { computeAccessibleName } from 'dom-accessibility-api';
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
  if (el.isContentEditable) return Boolean(String(el.innerText || el.textContent || '').trim());
  if (isCombobox(el) && comboboxCommitted(el)) return true;
  // Non-input comboboxes (for example select2 spans) show "Select an option" until a choice is made.
  if (el.getAttribute?.('role') === 'combobox' && el.tagName !== 'INPUT') return comboboxShownText(el) !== '';
  return String(el.value || '').trim() !== '';
}

/** Text shown by a non-input combobox, or '' when only placeholder text is showing. */
function comboboxShownText(el) {
  if (el.querySelector?.('[class*="placeholder" i]')) return '';
  const text = String(el.textContent || '').replace(/\s+/g, ' ').trim();
  return isPlaceholderOption({ text }) ? '' : text;
}

/** Text the user sees for a control's current value. Selects report the option text, which is what learned answers store. */
export function readValue(el) {
  if (el.tagName !== 'SELECT') return el.value;
  const chosen = el.selectedOptions[0];
  return chosen && !isPlaceholderOption(chosen) ? chosen.text : '';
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

/** Resolves an element id inside the node's own root (including an open shadow root) before falling back to document. */
function getElementByIdInRoot(root, id, doc) {
  if (!id) return null;
  if (root && typeof root.getElementById === 'function') {
    const local = root.getElementById(id);
    if (local) return local;
  }
  if (root && typeof root.querySelector === 'function') {
    const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id.replace(/([^\w-])/g, '\\$1');
    const local = root.querySelector(`#${escaped}`);
    if (local) return local;
  }
  return doc?.getElementById?.(id) || null;
}

/** Accessible name via W3C accname (dom-accessibility-api), with shadow-root aria-labelledby and minimal-DOM fallback. */
export function fieldLabel(el, doc) {
  if (!el) return '';
  const root = el.getRootNode?.() || doc;
  const labelledBy = (el.getAttribute?.('aria-labelledby') || '').split(/\s+/).filter(Boolean);

  // If aria-labelledby targets IDs inside an open shadow root, resolve them in that root first
  // because document.getElementById cannot see into shadow DOM.
  if (labelledBy.length && root && root !== doc) {
    const shadowParts = labelledBy
      .map((id) => getElementByIdInRoot(root, id, doc))
      .map((node) => String(node?.innerText || node?.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (shadowParts.length) return shadowParts.join(' ');
  }

  try {
    const computed = String(computeAccessibleName(el) || '').replace(/\s+/g, ' ').trim();
    if (computed) return computed;
  } catch {
    // Minimal test stubs may not implement full DOM interfaces required by dom-accessibility-api.
  }

  const parts = [];
  if (el.labels) parts.push(...[...el.labels].map((label) => label.innerText || label.textContent || ''));
  for (const id of labelledBy) {
    const node = getElementByIdInRoot(root, id, doc);
    parts.push(node?.innerText || node?.textContent || '');
  }
  parts.push(el.getAttribute?.('aria-label') || '', el.getAttribute?.('placeholder') || '');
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
  const contextRoot = questionBlock(el);
  return {
    label: rawLabel || fallbackLabel(el),
    name: el.name || el.id || '',
    domId: el.id || '',
    type: String(el.type || '').toLowerCase(),
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute('role') || '',
    placeholder: el.getAttribute('placeholder') || '',
    ariaLabel: el.getAttribute('aria-label') || '',
    ariaDescription: el.getAttribute('aria-description') || '',
    autocomplete: el.autocomplete,
    required: isRequired(el, rawLabel),
    context: sanitizeDomContext([
      contextText(el),
      ...(el.getAttribute?.('aria-describedby') || '').split(/\s+/).filter(Boolean).map((id) => doc.getElementById(id)?.innerText || ''),
    ].filter(Boolean).join(' '), contextRoot, el),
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

/** Removes values already entered in nearby controls before their surrounding text is sent to AI. */
export function sanitizeDomContext(text, root, extraControl = null) {
  let safeText = String(text || '');
  const controls = root?.querySelectorAll
    ? [...root.querySelectorAll('input, textarea, select, [contenteditable="true"], [role="combobox"], button[aria-haspopup="listbox"], button[aria-haspopup="menu"]')]
    : [];
  if (extraControl && !controls.includes(extraControl)) controls.push(extraControl);
  for (const control of controls) {
    const type = String(control.type || '').toLowerCase();
    const values = [
      ['checkbox', 'radio', 'hidden'].includes(type) ? '' : control.value,
      ...(control.selectedOptions ? [...control.selectedOptions].map((option) => option.textContent) : []),
      control.isContentEditable ? control.innerText || control.textContent : '',
      control.matches?.('button, [role="combobox"]') ? control.innerText || control.textContent : '',
    ];
    for (const value of values) {
      const current = String(value || '').trim();
      if (current.length >= 2 && current.length <= 500) {
        const escaped = current.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const boundaryMatch = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'giu');
        safeText = safeText.replace(boundaryMatch, '$1[existing value]');
      }
    }
  }
  return safeText.replace(/\s+/g, ' ').trim().slice(0, 500);
}

function questionBlock(el) {
  return el.closest('fieldset, li, [class*="field"], [class*="question"], [class*="form-group"]') || el.parentElement;
}

