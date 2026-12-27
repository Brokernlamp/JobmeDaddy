import { buildAgentPlanPrompt, isSafeAgentClick, parseAgentPlan, serializeAgentObservation } from '../core/agent-loop.js';
import { addSuccess } from '../core/autofill-report.js';
import { classifyField } from '../core/field-rules.js';
import { isPlaceholderOption } from '../core/options.js';
import { applyValue } from './dom-fill.js';
import { clickNode, inspectCustomDropdownOptions, sleep } from './autofill-interaction.js';
import { hasValue } from './field-dom.js';
import { isDropdownTrigger, scanApplicationControls } from './form-scanner.js';

async function createPlanner(learned = []) {
  if (globalThis.LanguageModel) {
    const availability = await globalThis.LanguageModel.availability?.({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
    if (availability === 'available' || availability === 'downloadable') {
      const nano = await globalThis.LanguageModel.create({ temperature: 0.1, topK: 3 });
      return {
        plan: async ({ observation, profile, job }) => {
          const raw = await nano.prompt(buildAgentPlanPrompt({ observation, profile, job, learned }));
          return parseAgentPlan(raw, { learned });
        },
        close: () => nano.destroy?.(),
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

async function collectElements(doc, scanned, { emptyOnly = false } = {}) {
  const byId = new Map();
  const elements = [];
  for (let index = 0; index < scanned.length; index++) {
    const entry = scanned[index];
    const filled = hasValue(entry.el);
    if (emptyOnly && filled) continue;
    const id = `el-${index + 1}`;
    byId.set(id, entry);
    let options = [];
    if (entry.el.tagName === 'SELECT') {
      options = [...entry.el.options].filter((o) => !isPlaceholderOption(o)).map((o) => o.text).filter(Boolean);
    } else if (!filled && isDropdownTrigger(entry.el)) {
      options = await inspectCustomDropdownOptions(entry.el);
    }
    elements.push({
      id,
      tag: entry.field.tag,
      type: entry.field.type,
      role: entry.field.role,
      label: entry.field.label || entry.field.name,
      groupLabel: entry.field.groupLabel || '',
      filled,
      required: entry.field.required,
      options,
    });
  }
  return { byId, elements };
}

/**
 * Agent 1: Field Planner & Memory Matcher.
 * Runs an Observe -> Plan -> Act -> Verify loop using Chrome's local LanguageModel or configured AI provider (OpenRouter/Gemini).
 * Never clicks Submit/Apply, never overwrites filled fields.
 */
export async function runAgenticLoop(doc, { profile = {}, job = {}, learned = [], report = null, maxSteps = 4 } = {}) {
  const planner = await createPlanner(learned);
  if (!planner) return { used: false, actionsApplied: 0 };

  let actionsApplied = 0;

  try {
    for (let step = 1; step <= maxSteps; step++) {
      const scanned = scanApplicationControls(doc);
      const { byId, elements } = await collectElements(doc, scanned);
      if (!elements.some((el) => !el.filled)) break;

      const observation = serializeAgentObservation({
        elements,
        pageTitle: doc.title || '',
        url: doc.location?.href || '',
        step,
      });

      const actions = await planner.plan({ observation, profile, job });
      if (!actions.length) break;

      let stepProgress = 0;
      let shouldStop = false;

      for (const act of actions) {
        if (act.action === 'done') {
          shouldStop = true;
          break;
        }
        if (act.action === 'scroll') {
          doc.defaultView?.scrollBy?.({ top: 450, behavior: 'smooth' });
          await sleep(200);
          continue;
        }
        if (act.confidence === 'low') continue;

        const target = byId.get(act.targetId);
        if (!target) continue;
        const { el, field } = target;

        if (hasValue(el)) continue;

        if (act.action === 'click') {
          if (classifyField(field)?.kind === 'skip') continue;
          if (!isSafeAgentClick(field.label || el.innerText || el.textContent)) continue;
          el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          clickNode(el);
          stepProgress += 1;
          actionsApplied += 1;
          await sleep(250);
          continue;
        }

        if ((act.action === 'fill' || act.action === 'select') && act.value) {
          el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          const res = await applyValue(el, act.value);
          if (res?.ok) {
            stepProgress += 1;
            actionsApplied += 1;
            if (report) addSuccess(report, field.label || field.name || field.tag);
          }
        }
      }

      if (shouldStop || stepProgress === 0) break;
    }
  } finally {
    planner.close();
  }

  return { used: true, actionsApplied };
}

/**
 * Agent 2: Reviewer & Verifier.
 * Re-scans for any still-empty fields after Agent 1 and attempts a targeted fill pass.
 */
export async function runVerifierAgent(doc, { profile = {}, job = {}, learned = [], report = null } = {}) {
  const scanned = scanApplicationControls(doc);
  const { byId, elements } = await collectElements(doc, scanned, { emptyOnly: true });
  if (!elements.length) return { used: false, actionsApplied: 0 };

  const planner = await createPlanner(learned);
  if (!planner) return { used: false, actionsApplied: 0 };

  let actionsApplied = 0;
  try {
    const observation = serializeAgentObservation({
      elements,
      pageTitle: doc.title || '',
      url: doc.location?.href || '',
      step: 99,
    });
    const actions = await planner.plan({ observation, profile, job });
    for (const act of actions) {
      if (act.confidence === 'low' || (act.action !== 'fill' && act.action !== 'select') || !act.value) continue;
      const target = byId.get(act.targetId);
      if (!target || hasValue(target.el)) continue;
      target.el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      const res = await applyValue(target.el, act.value);
      if (res?.ok) {
        actionsApplied += 1;
        if (report) addSuccess(report, target.field.label || target.field.name || target.field.tag);
      }
    }
  } finally {
    planner.close();
  }
  return { used: true, actionsApplied };
}
