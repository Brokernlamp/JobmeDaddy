import { jmdLog } from './debug-log.js';
import { isPlaceholderOption, matchOption, normalizeOption } from '../core/options.js';
import { queryAllDeep } from './form-scanner.js';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Give framework-controlled controls one paint to commit state before verification. */
export function waitForRender(el) {
  const view = el?.ownerDocument?.defaultView;
  if (typeof view?.requestAnimationFrame !== 'function') return sleep(40);
  return new Promise((resolve) => {
    let settled = false;
    let timer;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(finish, 80);
    view.requestAnimationFrame(() => view.requestAnimationFrame(finish));
  });
}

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
    // execCommand can report success yet leave old text such as a placeholder node behind. Replace it outright in that case.
    const collapse = (text) => String(text || '').replace(/\s+/g, ' ').trim();
    if (!inserted || collapse(el.innerText || el.textContent) !== collapse(value)) el.textContent = value;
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

export async function fillNativeSelect(el, wanted) {
  if (!el || el.tagName !== 'SELECT') return { ok: false, reason: 'Not a native select' };
  const usable = [...el.options].filter((option) => !isPlaceholderOption(option));
  const index = matchOption(usable, wanted);
  if (index < 0) return { ok: false, reason: 'No matching option available' };
  const option = usable[index];
  const optionIndex = [...el.options].indexOf(option);
  if (option.value === '' && optionIndex >= 0) el.selectedIndex = optionIndex;
  else setNativeValue(el, option.value);
  dispatchInput(el, option.text);
  dispatchBlur(el);
  await waitForRender(el);
  const chosen = el.selectedOptions?.[0];
  const ok = chosen && !isPlaceholderOption(chosen) && normalizeOption(chosen.text) === normalizeOption(option.text);
  return ok
    ? { ok: true, value: chosen.text }
    : { ok: false, reason: 'The browser did not retain the selected option' };
}

export async function fillNativeMultiSelect(el, wantedValues) {
  if (!el || el.tagName !== 'SELECT' || !el.multiple) return { ok: false, reason: 'Not a native multi-select' };
  const wanted = (wantedValues || []).map(normalizeOption).filter(Boolean);
  const selected = [];
  for (const option of [...el.options]) {
    if (wanted.includes(normalizeOption(option.text))) {
      option.selected = true;
      selected.push(option.text);
    }
  }
  const missing = wanted.filter((value) => !selected.some((text) => normalizeOption(text) === value));
  if (missing.length) jmdLog('MULTI_SELECT_NOT_IN_LIST', `${el.id || el.name || 'select'} skipped: ${missing.join(', ')}`);
  dispatchInput(el);
  dispatchBlur(el);
  await waitForRender(el);
  const actual = [...el.selectedOptions].map((option) => normalizeOption(option.text));
  const ok = selected.length > 0 && selected.every((text) => actual.includes(normalizeOption(text)));
  return ok
    ? { ok: true, value: selected.join(', ') }
    : { ok: false, reason: selected.length ? 'The browser did not keep every selected option' : 'None of the values are in this list' };
}

export function visible(node) {
  if (!node) return false;
  if (typeof node.getClientRects === 'function' && node.getClientRects().length === 0) return false;
  const style = node.ownerDocument?.defaultView?.getComputedStyle?.(node);
  return !(style && (style.display === 'none' || style.visibility === 'hidden'));
}

function findByIdDeep(root, id) {
  if (!root || !id) return null;
  return root.getElementById?.(id) || queryAllDeep(root, '[id]').find((node) => node.id === id) || null;
}

function closestAcrossShadowRoots(el, selector) {
  let node = el;
  while (node) {
    const match = node.closest?.(selector);
    if (match) return match;
    const root = node.getRootNode?.();
    if (!root?.host) break;
    node = root.host;
  }
  return null;
}

export function optionScope(el) {
  const doc = el.ownerDocument;
  const root = el.getRootNode?.() || doc;
  const ids = [el.getAttribute?.('aria-controls'), el.getAttribute?.('aria-owns')].filter(Boolean);
  for (const id of ids) {
    const node = findByIdDeep(root, id) || findByIdDeep(doc, id);
    if (node) return node;
  }
  return closestAcrossShadowRoots(
    el,
    '[role="combobox"], [role="listbox"], [class*="dropdown" i], [class*="menu" i], [class*="popover" i], [class*="popup" i]',
  ) || root || doc;
}

export function getVisibleOptions(el) {
  const scope = optionScope(el);
  const doc = el.ownerDocument;
  const root = el.getRootNode?.() || doc;
  const ids = [el.getAttribute?.('aria-controls'), el.getAttribute?.('aria-owns')].filter(Boolean);
  const hasExplicitScope = ids.some((id) => findByIdDeep(root, id) || findByIdDeep(doc, id));
  const selector =
    '[role="option"]:not([aria-disabled="true"]), [role="menuitem"]:not([aria-disabled="true"]), [data-option]:not([aria-disabled="true"]), [data-testid*="option" i]:not([aria-disabled="true"]), [id*="option" i]:not([aria-disabled="true"]), [class*="option" i]:not([aria-disabled="true"])';
  let nodes = scope && typeof scope.querySelectorAll === 'function'
    ? queryAllDeep(scope, selector)
    : [];
  if (
    nodes.length === 0 &&
    (scope?.getAttribute?.('role') === 'listbox' || hasExplicitScope) &&
    typeof scope.querySelectorAll === 'function'
  ) {
    nodes = queryAllDeep(scope, 'button:not([disabled]), li, [tabindex="-1"], :scope > *');
  }
  if (nodes.length === 0) {
    const linkedListboxes = hasExplicitScope
      ? queryAllDeep(scope, '[role="listbox"]').filter(visible)
      : [];
    const visibleListboxes = linkedListboxes.length
      ? linkedListboxes
      : !hasExplicitScope
        ? queryAllDeep(doc, '[role="listbox"]').filter(visible)
        : [];
    const listboxScopes = visibleListboxes.length === 1 ? visibleListboxes : [];
    nodes = listboxScopes.flatMap((listbox) => (
      queryAllDeep(listbox, 'button:not([disabled]), li, [tabindex="-1"], :scope > *')
    ));
  }
  if (nodes.length === 0 && scope !== doc && !hasExplicitScope) {
    nodes = queryAllDeep(doc, selector);
  }
  const seenLabels = new Set();
  return nodes.filter((node) => {
    if (!visible(node) || node.closest?.('jobmedaddy-panel')) return false;
    const text = String(node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim();
    const normalized = normalizeOption(text);
    // Placeholder text such as "Select an option" is not a choice. Ignoring it lets waitForOptions keep polling for real options.
    if (!normalized || isPlaceholderOption({ text }) || seenLabels.has(normalized)) return false;
    seenLabels.add(normalized);
    return true;
  });
}

export async function waitForOptions(el, attempts = 24, delayMs = 45) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const options = getVisibleOptions(el);
    if (options.length) return options;
    await sleep(delayMs);
  }
  return [];
}

export async function inspectCustomDropdownOptions(el) {
  if (!el) return [];
  const tagInfo = `${el.tagName}#${el.id || el.name || '?'}`;
  let options = getVisibleOptions(el);
  let openedByUs = false;
  jmdLog('DROPDOWN_INSPECT_START', `${tagInfo} initialVisible=${options.length}`);
  if (!options.length) {
    clickNode(el);
    openedByUs = true;
    options = await waitForOptions(el, 8, 45);
    jmdLog('DROPDOWN_INSPECT_OPENED', `${tagInfo} found=${options.length}`);
  }

  const labels = [...new Set(
    options
      .map((option) => String(option.innerText || option.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  )].slice(0, 500);

  if (openedByUs) {
    try {
      const KeyboardEventCtor = el.ownerDocument?.defaultView?.KeyboardEvent || globalThis.KeyboardEvent;
      if (KeyboardEventCtor) {
        el.dispatchEvent(new KeyboardEventCtor('keydown', { bubbles: true, key: 'Escape' }));
      }
      await sleep(25);
      if (getVisibleOptions(el).length > 0) {
        clickNode(el);
        jmdLog('DROPDOWN_INSPECT_TOGGLE_CLOSE', tagInfo);
      }
    } catch {}
  }
  return labels;
}

async function waitForDropdownCommit(el, wanted, timeoutMs = 1200, delayMs = 50) {
  const want = normalizedValue(wanted);
  const deadline = Date.now() + timeoutMs;
  const commitSelector =
    '[class*="single-value" i], [class*="singleValue" i], [data-testid*="value" i], [aria-selected="true"]';

  while (true) {
    const options = getVisibleOptions(el);
    const optionSelected = options.some((option) => (
      (option.getAttribute?.('aria-selected') === 'true' || option.getAttribute?.('data-selected') === 'true') &&
      normalizedValue(option.innerText || option.textContent || '') === want
    ));
    const root = closestAcrossShadowRoots(
      el,
      '[class*="container"], [class*="dropdown"], [class*="select"], [role="combobox"]',
    );
    const commitRoot = root || el.getRootNode?.() || el.ownerDocument;
    const committedNode = queryAllDeep(commitRoot, commitSelector).find(visible);
    const committedText = committedNode?.innerText || committedNode?.textContent || '';
    const exactCommit = [
      textControlValue(el),
      committedText,
      el.innerText || '',
    ].some((value) => normalizedValue(value) === want);
    const popupClosed = options.length === 0;
    if (optionSelected || (committedNode ? exactCommit : exactCommit && popupClosed)) return true;
    if (Date.now() >= deadline) return false;
    await sleep(delayMs);
  }
}

export async function fillCustomDropdown(el, wanted) {
  if (!el || !wanted) return { ok: false, reason: 'Missing dropdown or profile value' };
  const tagInfo = `${el.tagName}#${el.id || el.name || '?'}`;
  jmdLog('DROPDOWN_FILL_START', `${tagInfo} wanted="${wanted}"`);
  el.focus?.();
  if (getVisibleOptions(el).length === 0) {
    clickNode(el);
    jmdLog('DROPDOWN_CLICKED_TRIGGER', tagInfo);
    await sleep(35);
  } else {
    jmdLog('DROPDOWN_ALREADY_OPEN', tagInfo);
  }

  let search = null;
  if (el.isContentEditable || ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && !el.readOnly)) {
    search = el;
  } else if (el.tagName !== 'INPUT') {
    const scope = optionScope(el);
    search = queryAllDeep(
      scope,
      'input:not([disabled]):not([readonly]):not([type="hidden"]), [role="searchbox"]:not([aria-disabled="true"]), [contenteditable="true"]',
    ).find(visible) || null;
  }

  if (search) {
    jmdLog('DROPDOWN_TYPE_SEARCH', `${tagInfo} query="${wanted}"`);
    setTextValue(search, wanted);
  } else if (el.tagName !== 'BUTTON' && !el.readOnly) {
    try {
      el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a', ctrlKey: true }));
    } catch {}
  }

  let options = await waitForOptions(el);
  if (!options.length && search && String(wanted).includes(',')) {
    const shortQuery = String(wanted).split(',')[0].trim();
    if (shortQuery.length >= 2) {
      jmdLog('DROPDOWN_RETRY_SHORT_QUERY', `${tagInfo} query="${shortQuery}"`);
      setTextValue(search, shortQuery);
      options = await waitForOptions(el);
    }
  }
  if (!options.length && !search) {
    // Cascading lists (for example, states after a country) can fill in after the first click. Open it once more.
    jmdLog('DROPDOWN_REOPEN', `${tagInfo} no options yet, clicking again`);
    clickNode(el);
    options = await waitForOptions(el);
  }
  jmdLog('DROPDOWN_OPTIONS_FOUND', `${tagInfo} count=${options.length}`);
  if (!options.length) {
    try { el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })); } catch {}
    jmdLog('DROPDOWN_FAIL', `${tagInfo} No visible dropdown suggestions loaded`);
    return { ok: false, reason: 'No visible dropdown suggestions loaded' };
  }

  const index = matchOption(options.map((node) => ({
    text: node.innerText || node.textContent || '',
    value: node.getAttribute?.('value') || node.getAttribute?.('data-value') || '',
  })), wanted);
  jmdLog('DROPDOWN_MATCH_RESULT', `${tagInfo} index=${index} wanted="${wanted}"`);
  if (index < 0) {
    try { el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })); } catch {}
    jmdLog('DROPDOWN_FAIL', `${tagInfo} No safe matching dropdown option found`);
    return { ok: false, reason: 'No safe matching dropdown option found' };
  }

  const option = options[index];
  const optionText = String(option.innerText || option.textContent || '').trim();
  // A multi-select option that is already chosen would be toggled off by a click, so leave it as it is.
  const alreadySelected = option.getAttribute?.('aria-selected') === 'true';
  if (alreadySelected) jmdLog('DROPDOWN_ALREADY_SELECTED', `${tagInfo} option="${optionText}"`);
  else clickNode(option);
  jmdLog('DROPDOWN_CLICKED_OPTION', `${tagInfo} option="${optionText}" alreadySelected=${alreadySelected}`);
  // Verify the option that was clicked. A typed search such as "Pune, MH" usually commits just "Pune".
  const ok = await waitForDropdownCommit(el, optionText);
  jmdLog('DROPDOWN_VERIFY_COMMIT', `${tagInfo} ok=${ok}`);
  if (!ok) return { ok: false, reason: 'The custom dropdown did not verify the selected value' };
  dispatchBlur(el);
  return { ok: true, value: optionText };
}
