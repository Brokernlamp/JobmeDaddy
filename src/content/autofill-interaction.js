import { isPlaceholderOption, matchOption, normalizeOption } from '../core/options.js';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function setNativeValue(el, value) {
  const tag = el.tagName;
  const constructor = tag === 'TEXTAREA'
    ? globalThis.HTMLTextAreaElement
    : tag === 'SELECT'
      ? globalThis.HTMLSelectElement
      : globalThis.HTMLInputElement;
  const descriptor = constructor ? Object.getOwnPropertyDescriptor(constructor.prototype, 'value') : null;
  if (descriptor?.set) descriptor.set.call(el, value);
  else el.value = value;
}

export function dispatchInput(el, data = '') {
  el.focus?.();
  try {
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data }));
  } catch {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  el.dispatchEvent(new Event('change', { bubbles: true }));
  try {
    el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: data ? data.slice(-1) : '' }));
  } catch {}
}

export function dispatchBlur(el) {
  el.dispatchEvent(new Event('blur', { bubbles: true }));
  el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
}

export function clickNode(node) {
  if (!node) return;
  if (typeof node.click === 'function') {
    node.click();
    return;
  }
  const view = node.ownerDocument.defaultView;
  for (const type of ['mousedown', 'mouseup', 'click']) {
    node.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view }));
  }
}

export function normalizedValue(value) {
  return normalizeOption(value);
}

export function textControlValue(el) {
  if (!el) return '';
  if (el.isContentEditable) return String(el.innerText || el.textContent || '').trim();
  return String(el.value || '').trim();
}

export function setTextValue(el, value) {
  if (!el) return false;
  el.focus?.();
  if (el.isContentEditable) {
    const doc = el.ownerDocument;
    const selection = doc.getSelection?.();
    if (selection) {
      const range = doc.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const inserted = typeof doc.execCommand === 'function'
      ? doc.execCommand('insertText', false, value)
      : false;
    if (!inserted) el.textContent = value;
  } else {
    setNativeValue(el, value);
  }
  dispatchInput(el, value);
  return true;
}

export function verifyTextValue(el, wanted) {
  const actual = textControlValue(el);
  const want = normalizedValue(wanted);
  return Boolean(want && normalizedValue(actual) === want);
}

export function fillNativeSelect(el, wanted) {
  if (!el || el.tagName !== 'SELECT') return { ok: false, reason: 'Not a native select' };
  const usable = [...el.options].filter((option) => !isPlaceholderOption(option));
  const index = matchOption(usable, wanted);
  if (index < 0) return { ok: false, reason: 'No matching option available' };
  const option = usable[index];
  setNativeValue(el, option.value);
  dispatchInput(el, option.text);
  dispatchBlur(el);
  const chosen = el.selectedOptions?.[0];
  const ok = chosen && !isPlaceholderOption(chosen) && normalizeOption(chosen.text) === normalizeOption(option.text);
  return ok
    ? { ok: true, value: chosen.text }
    : { ok: false, reason: 'The browser did not retain the selected option' };
}

export function fillNativeMultiSelect(el, wantedValues) {
  if (!el || el.tagName !== 'SELECT' || !el.multiple) return { ok: false, reason: 'Not a native multi-select' };
  const wanted = (wantedValues || []).map(normalizeOption).filter(Boolean);
  const selected = [];
  for (const option of [...el.options]) {
    if (wanted.includes(normalizeOption(option.text))) {
      option.selected = true;
      selected.push(option.text);
    }
  }
  dispatchInput(el);
  dispatchBlur(el);
  const actual = [...el.selectedOptions].map((option) => normalizeOption(option.text));
  const ok = wanted.every((value) => actual.includes(value));
  return ok
    ? { ok: true, value: selected.join(', ') }
    : { ok: false, reason: 'Not every requested option was retained' };
}

function visible(node) {
  if (!node) return false;
  if (typeof node.getClientRects === 'function' && node.getClientRects().length === 0) return false;
  const style = node.ownerDocument?.defaultView?.getComputedStyle?.(node);
  return !(style && (style.display === 'none' || style.visibility === 'hidden'));
}

export function optionScope(el) {
  const doc = el.ownerDocument;
  const ids = [el.getAttribute?.('aria-controls'), el.getAttribute?.('aria-owns')].filter(Boolean);
  for (const id of ids) {
    const node = doc.getElementById(id);
    if (node) return node;
  }
  return el.closest?.('[role="combobox"], [role="listbox"], [class*="dropdown" i], [class*="menu" i], [class*="popover" i], [class*="popup" i]') || doc;
}

export function getVisibleOptions(el) {
  const scope = optionScope(el);
  const doc = el.ownerDocument;
  const selector =
    '[role="option"]:not([aria-disabled="true"]), [role="menuitem"]:not([aria-disabled="true"]), li[role="option"]:not([aria-disabled="true"]), [data-option]:not([aria-disabled="true"]), [class*="option"]:not([aria-disabled="true"])';
  let nodes = scope && typeof scope.querySelectorAll === 'function'
    ? [...scope.querySelectorAll(selector)]
    : [];
  if (nodes.length === 0 && scope !== doc) {
    nodes = [...doc.querySelectorAll(selector)];
  }
  return nodes.filter((node) => visible(node) && !node.closest?.('jobmedaddy-panel'));
}

export async function waitForOptions(el, attempts = 20, delayMs = 100) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const options = getVisibleOptions(el);
    if (options.length) return options;
    await sleep(delayMs);
  }
  return [];
}

export async function fillCustomDropdown(el, wanted) {
  if (!el || !wanted) return { ok: false, reason: 'Missing dropdown or profile value' };
  el.focus?.();
  clickNode(el);
  await sleep(120);

  let search = null;
  if (el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    search = el;
  } else {
    const scope = optionScope(el);
    search =
      scope?.querySelector?.('input:not([disabled]):not([type="hidden"]), [role="searchbox"]:not([aria-disabled="true"]), [contenteditable="true"]') ||
      null;
  }

  if (search) {
    setTextValue(search, wanted);
  } else if (el.tagName !== 'BUTTON') {
    try {
      el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a', ctrlKey: true }));
    } catch {}
  }

  const options = await waitForOptions(el);
  if (!options.length) {
    try { el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })); } catch {}
    return { ok: false, reason: 'No visible dropdown suggestions loaded' };
  }

  const index = matchOption(options.map((node) => ({
    text: node.innerText || node.textContent || '',
    value: node.getAttribute?.('value') || node.getAttribute?.('data-value') || '',
  })), wanted);
  if (index < 0) {
    try { el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })); } catch {}
    return { ok: false, reason: 'No safe matching dropdown option found' };
  }

  const option = options[index];
  clickNode(option);
  await sleep(120);

  const optionSelected =
    option.getAttribute?.('aria-selected') === 'true' ||
    option.getAttribute?.('data-selected') === 'true';
  const root = el.closest?.('[class*="container"], [class*="dropdown"], [class*="select"], [role="combobox"]');
  const committedNode = root?.querySelector?.(
    '[class*="single-value" i], [class*="singleValue" i], [data-testid*="value" i], [aria-selected="true"]',
  );
  const committed = [
    textControlValue(el),
    el.getAttribute?.('aria-label') || '',
    el.innerText || '',
    committedNode?.innerText || committedNode?.textContent || '',
  ].join(' ');
  const want = normalizedValue(wanted);
  const exactCommit =
    normalizedValue(textControlValue(el)) === want ||
    normalizedValue(committedNode?.innerText || committedNode?.textContent || '') === want ||
    normalizedValue(el.innerText || '') === want;
  const remainingOptions = getVisibleOptions(el);
  const popupClosed = remainingOptions.length === 0;
  const ok = optionSelected || (committedNode ? exactCommit : exactCommit && popupClosed);
  if (!ok) return { ok: false, reason: 'The custom dropdown did not verify the selected value' };
  dispatchBlur(el);
  return { ok: true, value: wanted };
}
