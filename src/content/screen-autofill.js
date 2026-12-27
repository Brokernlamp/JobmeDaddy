import { isSafeAgentClick } from '../core/agent-loop.js';
import { classifyField } from '../core/field-rules.js';
import { SCREEN_MAX_STEPS, mapPointToViewport } from '../core/screen-autofill.js';
import { addFailed, addSkipped, addSuccess, createAutofillReport } from '../core/autofill-report.js';
import { applyValue } from './dom-fill.js';
import { clickNode, sleep } from './autofill-interaction.js';
import { describeField, hasValue, isUsable } from './field-dom.js';

const PANEL_TAG = 'jobmedaddy-panel';
const SETTLE_MS = 500;
const CONTROL_SELECTOR = [
  'input', 'textarea', 'select', '[contenteditable="true"]', '[role="combobox"]', '[role="listbox"]',
  '[role="radio"]', '[role="checkbox"]', '[role="textbox"]', 'button', '[role="button"]',
].join(', ');

// Shadow DOM hides controls from document.elementFromPoint, so descend into open shadow roots.
function deepElementFromPoint(doc, x, y) {
  let el = doc.elementFromPoint(x, y);
  while (el?.shadowRoot) {
    const inner = el.shadowRoot.elementFromPoint(x, y);
    if (!inner || inner === el) break;
    el = inner;
  }
  return el;
}

/** The form control under a normalized screenshot point, or null (also null for the JobMeDaddy panel). */
function controlAt(doc, point) {
  const win = doc.defaultView;
  const { x, y } = mapPointToViewport(point, { width: win.innerWidth, height: win.innerHeight });
  const hit = deepElementFromPoint(doc, x, y);
  if (!hit || hit.closest(PANEL_TAG)) return null;
  const label = hit.closest('label');
  if (label?.control) return label.control;
  return hit.closest(CONTROL_SELECTOR);
}

/** Returns the field label when the control may be filled, or null after recording why it was skipped. */
function guardField(el, doc, report) {
  const field = describeField(el, doc);
  const label = field.label || 'Field';
  if (el.type === 'file') {
    addSkipped(report, label, 'File uploads are not filled by screen autofill.');
    return null;
  }
  const rule = classifyField(field);
  if (rule?.kind === 'skip') {
    addSkipped(report, label, rule.reason);
    return null;
  }
  if (!isUsable(el)) {
    addSkipped(report, label, 'Field is not editable.');
    return null;
  }
  return label;
}

async function runFieldAction(action, el, doc, report) {
  const label = guardField(el, doc, report);
  if (!label) return false;
  if (action.action === 'check') {
    if (!el.matches('input[type="checkbox"], input[type="radio"]')) {
      addSkipped(report, label, 'This control is not a checkbox or radio button.');
      return false;
    }
    if (el.checked) {
      addSkipped(report, label, 'Already checked.');
      return false;
    }
    clickNode(el);
    await sleep(SETTLE_MS);
    if (el.checked) {
      addSuccess(report, label);
      return true;
    }
    addFailed(report, label, 'The option did not stay checked.');
    return false;
  }
  if (hasValue(el)) {
    addSkipped(report, label, 'Field already has a value.');
    return false;
  }
  if (!action.value) {
    addSkipped(report, label, 'The plan gave no value for this field.');
    return false;
  }
  const result = await applyValue(el, action.value);
  if (result.ok) {
    addSuccess(report, label);
    return true;
  }
  addFailed(report, label, result.reason);
  return false;
}

async function runClickAction(action, el, report) {
  const text = (el.innerText || el.getAttribute('aria-label') || el.value || '').replace(/\s+/g, ' ').trim();
  if (el.closest('a[href]')) {
    addSkipped(report, text || 'Link', 'Links are not followed by screen autofill.');
    return false;
  }
  if (!isSafeAgentClick(text)) {
    addSkipped(report, text || 'Button', 'Blocked: this button could submit or remove data.');
    return false;
  }
  clickNode(el);
  addSuccess(report, `Clicked "${text.slice(0, 60)}"`);
  await sleep(SETTLE_MS * 2);
  return true;
}

/** Runs one planned action. Returns true when it changed the page. */
async function runAction(action, doc, report) {
  const win = doc.defaultView;
  if (action.action === 'scroll') {
    const direction = action.value.toLowerCase() === 'up' ? -1 : 1;
    win.scrollBy(0, direction * win.innerHeight * 0.8);
    await sleep(SETTLE_MS);
    return true;
  }
  if (action.action === 'done') return false;

  const el = controlAt(doc, action);
  if (!el) {
    addFailed(report, action.label || 'Field', 'No form control was found at that spot on the screen.');
    return false;
  }
  if (action.action === 'click') return runClickAction(action, el, report);
  return runFieldAction(action, el, doc, report);
}

/**
 * Runs the screen loop in the top frame: capture, plan with Gemini, act, repeat.
 * Returns { report, steps, error }. Errors are returned, not thrown, so the panel can show them.
 */
export async function runScreenAutofill(doc, job, targets = []) {
  const report = createAutofillReport();
  const history = [];
  let steps = 0;
  try {
    for (let step = 1; step <= SCREEN_MAX_STEPS; step++) {
      steps = step;
      const response = await chrome.runtime.sendMessage({ type: 'SCREEN_AUTOFILL_STEP', job, step, history, targets });
      if (response?.error) return { report, steps, error: response.error };
      const plan = response?.plan || { done: true, summary: '', actions: [] };
      if (plan.summary) history.push(plan.summary);

      let acted = false;
      for (const action of plan.actions) {
        if (await runAction(action, doc, report)) acted = true;
      }
      if (plan.done || plan.actions.length === 0) break;
      // Stop when nothing changed, so a stuck page cannot loop until the step limit.
      if (!acted) break;
      await sleep(SETTLE_MS);
    }
  } catch (error) {
    return { report, steps, error: error.message };
  }
  return { report, steps };
}
