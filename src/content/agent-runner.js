import {
  AGENT_PLAN_SCHEMA,
  buildAgentPlanPrompt,
  isSafeAgentClick,
  parseAgentPlan,
  resolveSelectValue,
  selectAgentActions,
  serializeAgentObservation,
} from '../core/agent-loop.js';
import { addFailed, addSuccess, setTodoStatus } from '../core/autofill-report.js';
import { classifyField } from '../core/field-rules.js';
import { isPlaceholderOption } from '../core/options.js';
import { applyValue } from './dom-fill.js';
import { clickNode, inspectCustomDropdownOptions, sleep } from './autofill-interaction.js';
import { hasValue } from './field-dom.js';
import { jmdLog } from './debug-log.js';
import { rememberControl } from './field-highlight.js';
import { fillBeat } from './fill-pacer.js';
import { isDateInput, isDropdownTrigger, scanApplicationControls } from './form-scanner.js';

async function createPlanner(learned = []) {
  if (globalThis.LanguageModel) {
    const availability = await globalThis.LanguageModel.availability?.({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
    if (availability === 'available' || availability === 'downloadable') {
      return {
        plan: async ({ observation, profile, job }) => {
          // Each observation is self-contained, so a fresh session per call avoids stale earlier turns and prefill growth.
          const nano = await globalThis.LanguageModel.create({ temperature: 0.1, topK: 3 });
          try {
            const raw = await nano.prompt(buildAgentPlanPrompt({ observation, profile, job, learned }), {
              responseConstraint: AGENT_PLAN_SCHEMA,
            });
            return parseAgentPlan(raw, { learned });
          } finally {
            nano.destroy?.();
          }
        },
        close: () => {},
      };
    }
  }
  if (globalThis.chrome?.runtime?.sendMessage) {
    return {
      plan: async ({ observation, profile, job }) => {
        const res = await chrome.runtime.sendMessage({
          type: 'AI_AGENT_PLAN',
          observation,
          profile,
          job,
          learned,
        });
        return Array.isArray(res?.actions) ? res.actions : [];
      },
      close: () => {},
    };
  }
  return null;
}

const MAX_ATTEMPTS_PER_FIELD = 2;
const VERIFIER_PASSES = 2;
const DATE_TYPES = new Set(['date', 'datetime-local', 'month']);

function createRunState() {
  return { optionCache: new Map(), failures: new Map(), attempts: new Map() };
}

function controlKind(el) {
  if (el.tagName === 'SELECT') return el.multiple ? 'multi-select' : 'select';
  if (isDateInput(el)) return 'date';
  if (isDropdownTrigger(el)) return 'dropdown';
  if (el.tagName === 'TEXTAREA') return 'textarea';
  if (el.isContentEditable) return 'rich-text';
  if (el.tagName === 'INPUT' && DATE_TYPES.has(String(el.type || '').toLowerCase())) return 'date';
  return 'text';
}

async function optionsFor(el, state) {
  if (el.tagName === 'SELECT') {
    return [...el.options].filter((o) => !isPlaceholderOption(o)).map((o) => o.text).filter(Boolean);
  }
  if (!isDropdownTrigger(el)) return [];
  if (!state.optionCache.has(el)) state.optionCache.set(el, await inspectCustomDropdownOptions(el));
  return state.optionCache.get(el);
}

/** Lists only empty, not-yet-exhausted, non-sensitive controls for the planner. Filled ones are never shown. */
async function collectElements(scanned, state, { emptyOnly = false, isDecided = null } = {}) {
  const byId = new Map();
  const elements = [];
  for (let index = 0; index < scanned.length; index++) {
    const entry = scanned[index];
    const filled = hasValue(entry.el);
    if (emptyOnly && filled) continue;
    // Controls the main pass already decided (filled, needs review, or skipped) are never revisited.
    if (isDecided && isDecided(entry.el)) continue;
    if (!filled && (state.attempts.get(entry.el) || 0) >= MAX_ATTEMPTS_PER_FIELD) continue;
    if (classifyField(entry.field)?.kind === 'skip') continue;
    const id = `el-${index + 1}`;
    byId.set(id, entry);
    elements.push({
      id,
      kind: controlKind(entry.el),
      tag: entry.field.tag,
      type: entry.field.type,
      role: entry.field.role,
      label: entry.field.label || entry.field.name,
      groupLabel: entry.field.groupLabel || '',
      filled,
      required: entry.field.required,
      lastError: state.failures.get(entry.el) || '',
      options: await optionsFor(entry.el, state),
    });
  }
  return { byId, elements };
}

/** Applies one planned action, verifies it, and records the outcome for the next planner call. */
async function applyOne(act, entry, state) {
  const { el, field } = entry;
  const name = field.label || field.name || field.tag;
  state.attempts.set(el, (state.attempts.get(el) || 0) + 1);
  el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  if (act.action === 'click') {
    state.attempts.set(el, MAX_ATTEMPTS_PER_FIELD);
    if (!isSafeAgentClick(field.label || el.innerText || el.textContent)) {
      jmdLog('AGENT_CLICK_BLOCKED', `"${name}" label is not safe to click`);
      state.failures.set(el, 'Button label is not safe to click');
      return false;
    }
    jmdLog('AGENT_CLICK', `"${name}"`);
    clickNode(el);
    await sleep(250);
    state.failures.delete(el);
    return true;
  }
  jmdLog('AGENT_FILL', `"${name}" ${act.action} value="${String(act.value || '').slice(0, 60)}" attempt=${state.attempts.get(el)}`);
  const kind = controlKind(el);
  let value = act.value;
  if (kind === 'select' || kind === 'multi-select') {
    const resolved = resolveSelectValue(await optionsFor(el, state), act.value, { multiple: kind === 'multi-select' });
    if (!resolved.ok) {
      jmdLog('AGENT_FILL_FAILED', `"${name}" ${resolved.reason}`);
      state.failures.set(el, resolved.reason);
      return false;
    }
    value = resolved.value;
  }
  const res = await applyValue(el, value);
  if (res?.ok) {
    state.failures.delete(el);
    return true;
  }
  jmdLog('AGENT_FILL_FAILED', `"${name}" ${res?.reason || 'Could not verify the value'}`);
  state.failures.set(el, res?.reason || 'Could not verify the value');
  return false;
}

function pageChanged(doc, plannedElements) {
  const now = scanApplicationControls(doc).map((entry) => entry.el);
  return now.length !== plannedElements.length || now.some((el, i) => el !== plannedElements[i]);
}

/**
 * Works through planned actions one field at a time. After each field it checks the page:
 * if controls appeared or disappeared, it stops so the planner can observe the new page.
 */
async function completeOneByOne(doc, queue, byId, plannedElements, state, report) {
  let applied = 0;
  for (const act of queue) {
    const entry = byId.get(act.targetId);
    if (!entry || hasValue(entry.el)) {
      jmdLog('AGENT_SKIP', `${act.targetId} ${!entry ? 'is no longer on the page' : 'already has a value'}`);
      continue;
    }
    const label = entry.field.label || entry.field.name || entry.field.tag;
    rememberControl(label, entry.el);
    if (report) setTodoStatus(report, label, 'filling');
    await fillBeat();
    const ok = await applyOne(act, entry, state);
    if (ok) {
      applied += 1;
      if (report) addSuccess(report, label);
    } else if (report) {
      setTodoStatus(report, label, 'pending');
    }
    if (pageChanged(doc, plannedElements)) {
      jmdLog('AGENT_REPLAN', 'controls changed after this field, planner will look again');
      break;
    }
  }
  return applied;
}

function reportUnfilled(doc, state, report) {
  if (!report) return;
  for (const entry of scanApplicationControls(doc)) {
    const reason = state.failures.get(entry.el);
    if (reason && !hasValue(entry.el)) {
      addFailed(report, entry.field.label || entry.field.name || entry.field.tag, reason);
    }
  }
}

/**
 * Agent 1: Field Planner & Memory Matcher.
 * Runs an Observe -> Plan -> Act -> Verify loop using Chrome's local LanguageModel or configured AI provider (OpenRouter/Gemini).
 * Never clicks Submit/Apply, never overwrites filled fields.
 */
export async function runAgenticLoop(doc, { profile = {}, job = {}, learned = [], report = null, maxSteps = 6, isDecided = null } = {}) {
  const planner = await createPlanner(learned);
  if (!planner) return { used: false, actionsApplied: 0 };

  const state = createRunState();
  let actionsApplied = 0;

  try {
    for (let step = 1; step <= maxSteps; step++) {
      const scanned = scanApplicationControls(doc);
      const { byId, elements } = await collectElements(scanned, state, { emptyOnly: true, isDecided });
      jmdLog('AGENT_STEP', `${step}/${maxSteps} empty controls=${elements.length}`);
      if (!elements.length) break;

      const observation = serializeAgentObservation({
        elements,
        pageTitle: doc.title || '',
        url: doc.location?.href || '',
        step,
      });

      const actions = await planner.plan({ observation, profile, job });
      const queue = selectAgentActions(actions, elements.map((el) => el.id));
      jmdLog('AGENT_PLAN', `planner returned ${actions.length} action(s), ${queue.length} usable`);
      if (!queue.length) break;

      actionsApplied += await completeOneByOne(doc, queue, byId, scanned.map((e) => e.el), state, report);
    }
  } finally {
    planner.close();
  }

  return { used: true, actionsApplied };
}

/**
 * Agent 2: Reviewer & Verifier.
 * Re-scans for any still-empty fields after Agent 1, fills them one at a time, and reports what is still empty.
 */
export async function runVerifierAgent(doc, { profile = {}, job = {}, learned = [], report = null, isDecided = null } = {}) {
  if (!scanApplicationControls(doc).some((entry) => !hasValue(entry.el) && !(isDecided && isDecided(entry.el)))) {
    return { used: false, actionsApplied: 0 };
  }

  const planner = await createPlanner(learned);
  if (!planner) return { used: false, actionsApplied: 0 };

  const state = createRunState();
  let actionsApplied = 0;
  try {
    for (let pass = 1; pass <= VERIFIER_PASSES; pass++) {
      const scanned = scanApplicationControls(doc);
      const { byId, elements } = await collectElements(scanned, state, { emptyOnly: true, isDecided });
      jmdLog('VERIFIER_PASS', `${pass}/${VERIFIER_PASSES} empty controls=${elements.length}`);
      if (!elements.length) break;

      const observation = serializeAgentObservation({
        elements,
        pageTitle: doc.title || '',
        url: doc.location?.href || '',
        step: 99,
      });
      const actions = await planner.plan({ observation, profile, job });
      const queue = selectAgentActions(actions, elements.map((el) => el.id));
      jmdLog('VERIFIER_PLAN', `planner returned ${actions.length} action(s), ${queue.length} usable`);
      if (!queue.length) break;

      actionsApplied += await completeOneByOne(doc, queue, byId, scanned.map((e) => e.el), state, report);
    }
    reportUnfilled(doc, state, report);
  } finally {
    planner.close();
  }
  return { used: true, actionsApplied };
}
