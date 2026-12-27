// Lights up only the field being filled right now (a pulsing blue glow) and any field that needs the user (an orange glow).
// The glow is removed as soon as a field completes, so finished fields are not highlighted.
// Styles are set inline so the highlight also shows inside shadow DOM fields.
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
