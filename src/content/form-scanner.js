import { describeField, isUsable } from './field-dom.js';

const EXCLUDED_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'password', 'captcha', 'search']);

function scanTree(root) {
  if (!root?.querySelectorAll) return [];
  const nodes = [
    ...root.querySelectorAll(
      'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="textbox"], button[aria-haspopup="listbox"], button[aria-haspopup="menu"]',
    ),
  ];
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) nodes.push(...scanTree(el.shadowRoot));
  }
  return nodes;
}

export function isVisibleControl(el) {
  if (!el || el.disabled || el.readOnly || el.closest?.('jobmedaddy-panel')) return false;
  if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
  const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return true;
}

export function describeControl(el, doc) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    return describeField(el, doc);
  }
  const labelParts = [
    el.getAttribute?.('aria-label'),
    el.getAttribute?.('aria-labelledby') ? el.getAttribute('aria-labelledby').split(/\s+/).map((id) => doc.getElementById(id)?.innerText).join(' ') : '',
    el.getAttribute?.('placeholder'),
    el.innerText,
  ].filter(Boolean);
  return {
    label: labelParts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 300),
    name: el.name || el.id || '',
    type: el.getAttribute?.('role') || el.getAttribute?.('aria-haspopup') || '',
    tag: el.tagName?.toLowerCase() || 'custom',
    autocomplete: el.getAttribute?.('aria-autocomplete') || '',
    required: el.required || el.getAttribute?.('aria-required') === 'true',
    context: el.innerText?.slice(0, 300) || el.closest?.('fieldset, li, [class*="field"], [class*="question"], [class*="form-group"]')?.innerText?.slice(0, 300) || '',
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
    if (el.tagName === 'INPUT') {
      const type = String(el.type || 'text').toLowerCase();
      if (EXCLUDED_TYPES.has(type) && type !== 'radio' && type !== 'checkbox') return false;
      if (type === 'radio' || type === 'checkbox') return false;
      const trapText = `${el.name || ''} ${el.id || ''} ${el.getAttribute?.('aria-label') || ''} ${el.placeholder || ''}`;
      if (/honey[-_\s]*pot|honeypot|hidden trap/i.test(trapText)) return false;
      if (el.closest?.('[role="option"]')) return false;
    }
    if (el.tagName === 'BUTTON' && el.getAttribute('aria-haspopup') === null) return false;
    return true;
  }).map((el) => ({
    el,
    field: describeControl(el, doc),
  }));
}
