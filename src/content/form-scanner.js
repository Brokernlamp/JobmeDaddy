import { describeField, fieldLabel, isUsable, sanitizeDomContext } from './field-dom.js';
import { DOB_LABEL_RE } from '../core/field-rules.js';

const EXCLUDED_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'password', 'captcha', 'search']);
const CONTROL_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="textbox"], button[aria-haspopup="listbox"], button[aria-haspopup="menu"]';

export function queryAllDeep(root, selector) {
  if (!root?.querySelectorAll) return [];
  const nodes = [];
  const seen = new Set();
  for (const node of root.querySelectorAll(selector)) {
    if (!seen.has(node)) {
      seen.add(node);
      nodes.push(node);
    }
  }
  for (const el of root.querySelectorAll('*')) {
    if (!el.shadowRoot) continue;
    for (const node of queryAllDeep(el.shadowRoot, selector)) {
      if (!seen.has(node)) {
        seen.add(node);
        nodes.push(node);
      }
    }
  }
  return nodes;
}

function scanTree(root) {
  return queryAllDeep(root, CONTROL_SELECTOR);
}

export function isDropdownTrigger(el) {
  const role = el.getAttribute?.('role');
  const haspopup = String(el.getAttribute?.('aria-haspopup') || '').toLowerCase();
  if (role === 'combobox' || haspopup === 'listbox' || haspopup === 'menu') return true;
  // Many portals (AntD, MUI, Naukri) render dropdowns as <input readonly aria-expanded="..." />.
  if (
    el.tagName === 'INPUT' &&
    el.readOnly &&
    (el.getAttribute?.('aria-controls') || el.getAttribute?.('aria-expanded') !== null)
  ) {
    return true;
  }
  return false;
}

/**
 * True for native date and month inputs, and for text inputs that open a calendar.
 * Calendar widgets are often readonly, so the scanner keeps them and the date filler handles them.
 */
export function isDateInput(el) {
  if (el?.tagName !== 'INPUT') return false;
  const type = String(el.type || 'text').toLowerCase();
  if (type === 'date' || type === 'month') return true;
  if (type !== 'text') return false;
  const placeholder = el.getAttribute?.('placeholder') || '';
  if (/[dmy]{2}\W[dmy]{2}\W[dmy]{4}|yyyy\W?mm\W?dd/i.test(placeholder)) return true;
  const popup = String(el.getAttribute?.('aria-haspopup') || '').toLowerCase();
  if (popup === 'dialog' || popup === 'grid') return true;
  if (/date-?picker|calendar/i.test(`${el.className || ''} ${el.id || ''} ${el.name || ''}`)) return true;
  return DOB_LABEL_RE.test(fieldLabel(el, el.ownerDocument));
}

export function isVisibleControl(el) {
  if (!el || el.disabled || el.closest?.('jobmedaddy-panel')) return false;
  if (el.readOnly && !isDropdownTrigger(el) && !isDateInput(el)) return false;
  if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
  const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return true;
}

export function describeControl(el, doc) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    return describeField(el, doc);
  }
  const contextRoot = el.closest?.('fieldset, li, [class*="field"], [class*="question"], [class*="form-group"]') || el.parentElement;
  const context = sanitizeDomContext(el.innerText || contextRoot?.innerText || '', contextRoot, el);
  const computedLabel = fieldLabel(el, doc);
  const label = (computedLabel || el.getAttribute?.('placeholder') || context).slice(0, 300);
  return {
    label,
    name: el.name || el.id || '',
    domId: el.id || '',
    type: el.getAttribute?.('role') || el.getAttribute?.('aria-haspopup') || '',
    tag: el.tagName?.toLowerCase() || 'custom',
    role: el.getAttribute?.('role') || '',
    placeholder: el.getAttribute?.('placeholder') || '',
    ariaLabel: el.getAttribute?.('aria-label') || '',
    ariaDescription: el.getAttribute?.('aria-description') || '',
    autocomplete: el.getAttribute?.('aria-autocomplete') || '',
    required: el.required || el.getAttribute?.('aria-required') === 'true',
    context,
  };
}

export function scanApplicationControls(doc) {
  const controls = scanTree(doc);
  const seen = new Set();
  return controls.filter((el) => {
    if (seen.has(el)) return false;
    seen.add(el);
    if (el.closest?.('jobmedaddy-panel')) return false;
    if (!isVisibleControl(el)) return false;
    if (el.tagName === 'OPTION' || el.tagName === 'OPTGROUP') return false;
    if (el.getAttribute?.('role') === 'listbox') return false;
    if (el.tagName === 'INPUT') {
      const type = String(el.type || 'text').toLowerCase();
      if (EXCLUDED_TYPES.has(type) && type !== 'radio' && type !== 'checkbox') return false;
      if (type === 'radio' || type === 'checkbox') return false;
      const trapText = `${el.name || ''} ${el.id || ''} ${el.getAttribute?.('aria-label') || ''} ${el.placeholder || ''}`;
      if (/honey[-_\s]*pot|honeypot|hidden trap/i.test(trapText)) return false;
      if (el.closest?.('[role="option"]')) return false;
    }
    if (el.tagName === 'BUTTON' && !isDropdownTrigger(el)) return false;
    // select2 nests a role="textbox" placeholder span inside its role="combobox" trigger. That span is part of the trigger, not a field.
    if (el.getAttribute?.('role') === 'textbox' && el.parentElement?.closest?.('[role="combobox"]')) return false;
    return true;
  }).map((el) => ({
    el,
    field: describeControl(el, doc),
  }));
}
