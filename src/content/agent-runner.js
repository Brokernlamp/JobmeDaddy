import { buildAgentPlanPrompt, isSafeAgentClick, parseAgentPlan, serializeAgentObservation } from '../core/agent-loop.js';
import { classifyField } from '../core/field-rules.js';
import { applyValue } from './dom-fill.js';
import { clickNode, sleep } from './autofill-interaction.js';
import { hasValue } from './field-dom.js';
import { scanApplicationControls } from './form-scanner.js';

/**
 * Runs an in-page Observe -> Plan -> Act -> Verify loop using Chrome's local LanguageModel.
 * Never clicks Submit/Apply, never overwrites filled fields, and never auto-answers sensitive fields.
 */
export async function runAgenticLoop(doc, { profile = {}, job = {}, maxSteps = 4 } = {}) {
  if (!globalThis.LanguageModel) return { used: false, actionsApplied: 0 };
  const availability = await globalThis.LanguageModel.availability?.({
    expectedInputs: [{ type: 'text', languages: ['en'] }],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  });
  if (availability !== 'available' && availability !== 'downloadable') {
    return { used: false, actionsApplied: 0 };
  }

  const nano = await globalThis.LanguageModel.create({ temperature: 0.1, topK: 3 });
  let actionsApplied = 0;

  try {
    for (let step = 1; step <= maxSteps; step++) {
      const scanned = scanApplicationControls(doc);
      const byId = new Map();
      const elements = scanned.map((entry, index) => {
        const id = `el-${index + 1}`;
        byId.set(id, entry);
        return {
          id,
          tag: entry.field.tag,
          type: entry.field.type,
          role: entry.field.role,
          label: entry.field.label || entry.field.name,
          groupLabel: entry.field.groupLabel || '',
          filled: hasValue(entry.el),
          required: entry.field.required,
          options: entry.el.tagName === 'SELECT'
            ? [...entry.el.options].map((o) => o.text).filter(Boolean)
            : [],
        };
      });

      const observation = serializeAgentObservation({
        elements,
        pageTitle: doc.title || '',
        url: doc.location?.href || '',
        step,
      });

      const raw = await nano.prompt(buildAgentPlanPrompt({ observation, profile, job }));
      const actions = parseAgentPlan(raw);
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

        if (classifyField(field)?.kind === 'skip') continue;
        if (hasValue(el)) continue;

        if (act.action === 'click') {
          if (!isSafeAgentClick(field.label || el.innerText || el.textContent)) continue;
          el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          clickNode(el);
          stepProgress += 1;
          actionsApplied += 1;
          await sleep(200);
          continue;
        }

        if ((act.action === 'fill' || act.action === 'select') && act.value) {
          el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          const res = await applyValue(el, act.value);
          if (res?.ok) {
            stepProgress += 1;
            actionsApplied += 1;
          }
        }
      }

      if (shouldStop || stepProgress === 0) break;
    }
  } finally {
    nano.destroy?.();
  }

  return { used: true, actionsApplied };
}
