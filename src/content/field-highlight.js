// Lights up only the field being filled right now (a pulsing blue glow) and any field that needs the user (an orange glow).
// The glow is removed as soon as a field completes, so finished fields are not highlighted.
// Styles are set inline so the highlight also shows inside shadow DOM fields.
import { jmdLog } from './debug-log.js';
import { scanApplicationControls } from './form-scanner.js';

const STYLES = {
  active: { outline: '3px solid #2563eb', boxShadow: '0 0 0 6px rgba(37, 99, 235, 0.3)' },
  review: { outline: '3px solid #f97316', boxShadow: '0 0 0 5px rgba(249, 115, 22, 0.4)' },
};

const controlsByLabel = new Map();
const painted = new Map();

/** Stops a glow that a previous field left on a control, so only the current field is lit. */
let activeEl = null;

/** Remembers which control belongs to a checklist label, so a later status change can highlight it. */
export function rememberControl(label, el) {
  if (!label || !el) return;
  if (!controlsByLabel.has(label)) controlsByLabel.set(label, new Set());
  controlsByLabel.get(label).add(el);
}

/**
 * Updates the glow for a label from its checklist status.
 * filling lights the control blue, success removes the glow, and needs review or failed lights it orange.
 */
export function highlightLabel(label, status) {
  const controls = controlsByLabel.get(label) || [];
  if (status === 'filling') {
    if (activeEl && activeEl !== controls[0]) unpaint(activeEl);
    for (const el of controls) paint(el, 'active');
    activeEl = controls[0] || null;
    return;
  }
  if (status === 'needs_review' || status === 'failed') {
    for (const el of controls) paint(el, 'review');
    if (activeEl && controls.includes(activeEl)) activeEl = null;
    return;
  }
  for (const el of controls) unpaint(el);
  if (activeEl && controls.includes(activeEl)) activeEl = null;
}

function paint(el, state) {
  if (!painted.has(el)) painted.set(el, { outline: el.style.outline, boxShadow: el.style.boxShadow });
  const style = STYLES[state];
  el.style.setProperty('outline', style.outline, 'important');
  el.style.setProperty('box-shadow', style.boxShadow, 'important');
  el.dataset.jmdFill = state;
}

function unpaint(el) {
  const before = painted.get(el);
  if (!before) return;
  el.style.removeProperty('outline');
  el.style.removeProperty('box-shadow');
  if (before.outline) el.style.outline = before.outline;
  if (before.boxShadow) el.style.boxShadow = before.boxShadow;
  delete el.dataset.jmdFill;
  painted.delete(el);
}

const FOCUS_SOURCE = 'jmd-focus-field';

/** The wizard page the last autofill run reached. Review rows from earlier pages can navigate back to it. */
let wizardPage = 1;
export function setWizardPage(page) {
  wizardPage = Math.max(1, Number(page) || 1);
}

const BACK_BUTTON_RE = /^(back|previous|go back)\b/i;
const MAX_JUMP_BACK_CLICKS = 6;

function findBackButton() {
  const candidates = [...document.querySelectorAll('button, a, [role="button"], input[type="button"]')];
  return candidates.find((el) => {
    if (el.closest?.('jobmedaddy-panel') || el.disabled || el.getAttribute?.('aria-disabled') === 'true') return false;
    if (!el.getClientRects?.().length) return false;
    const text = el.innerText || el.textContent || el.value || el.getAttribute?.('aria-label') || '';
    return BACK_BUTTON_RE.test(String(text).replace(/\s+/g, ' ').trim());
  }) || null;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Focuses a checklist label. When it lives on an earlier wizard page, clicks Back until that page is shown, then focuses it. */
export async function jumpToLabel(label, page = 1) {
  const target = Number(page) || 1;
  const findEntry = () => scanApplicationControls(document).find((item) => (item.field.label || item.field.name || item.field.tag) === label);
  // The page counter is per frame and can be stale, so decide from what is on screen: go back only while the label is missing.
  let entry = findEntry();
  for (let back = 0; !entry && target > 1 && back < MAX_JUMP_BACK_CLICKS; back++) {
    const button = findBackButton();
    if (!button) break;
    button.click();
    wizardPage = Math.max(1, wizardPage - 1);
    jmdLog('JUMP_BACK', `"${label}" is on page ${target}, clicked Back`);
    await wait(900);
    entry = findEntry();
  }
  if (entry) {
    rememberControl(label, entry.el);
    entry.el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    entry.el.focus?.({ preventScroll: true });
    return true;
  }
  return focusLabel(label);
}


/** Scrolls to and focuses the control for a checklist label. Returns false when this frame does not have it. */
export function focusLabel(label) {
  const target = [...(controlsByLabel.get(label) || [])].find((el) => el.isConnected);
  if (!target) return false;
  target.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  target.focus?.({ preventScroll: true });
  return true;
}

/** Asks every iframe on the page to focus the label, for fields that live inside an embedded form. */
export function focusLabelInFrames(label) {
  for (const frame of document.querySelectorAll('iframe')) {
    frame.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    frame.contentWindow?.postMessage({ source: FOCUS_SOURCE, label }, '*');
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('message', (event) => {
    if (event.data?.source === FOCUS_SOURCE) focusLabel(event.data.label);
  });
}

/** Removes every highlight from an earlier run, so each run starts clean. */
export function clearFieldHighlights() {
  for (const [el, before] of painted) {
    el.style.removeProperty('outline');
    el.style.removeProperty('box-shadow');
    if (before.outline) el.style.outline = before.outline;
    if (before.boxShadow) el.style.boxShadow = before.boxShadow;
    delete el.dataset.jmdFill;
  }
  painted.clear();
  controlsByLabel.clear();
  activeEl = null;
}
