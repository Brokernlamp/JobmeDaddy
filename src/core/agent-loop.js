import { normalizeConfidence } from './autofill-ai.js';
import { matchOptionWithConfidence } from './options.js';

const UNSAFE_CLICK_RE = /\b(submit|apply|send|finish|complete|confirm|delete|remove|cancel)\b/i;
const VALID_ACTIONS = new Set(['fill', 'select', 'click', 'scroll', 'done']);
const FIELD_ACTIONS = new Set(['fill', 'select', 'click']);
const ACCEPTED_SELECT_CONFIDENCE = new Set(['high', 'medium']);
export const AGENT_MAX_ACTIONS = 3;

/** JSON schema passed to the local model so it can only return the plan shape parseAgentPlan reads. */
export const AGENT_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['fill', 'select', 'click'] },
          targetId: { type: 'string' },
          memoryId: { type: 'string' },
          value: { type: 'string' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['action', 'targetId'],
      },
    },
  },
  required: ['actions'],
};

/**
 * Maps a planned value to the exact option text(s) of a select. Each value must match a listed option
 * with high or medium confidence, so "No" never resolves to "None" or "Not applicable".
 * For multi-select, the value is split on commas, semicolons, or pipes, and every part must match.
 */
export function resolveSelectValue(options, rawValue, { multiple = false } = {}) {
  const list = Array.isArray(options) ? options : [];
  const parts = multiple
    ? String(rawValue || '').split(/[,;|]+/).map((part) => part.trim()).filter(Boolean)
    : [String(rawValue || '').trim()].filter(Boolean);
  if (!parts.length) return { ok: false, reason: 'No value to select' };
  if (!list.length) return { ok: false, reason: 'This control has no options' };

  const canonical = [];
  for (const part of parts) {
    const match = matchOptionWithConfidence(list, part);
    if (match.index < 0 || !ACCEPTED_SELECT_CONFIDENCE.has(match.confidence)) {
      return { ok: false, reason: `"${part}" is not one of the listed options` };
    }
    const text = String(list[match.index]);
    if (!canonical.includes(text)) canonical.push(text);
  }
  return { ok: true, value: canonical.join(', ') };
}

/**
 * Returns true only when clicking a button/control is safe (never Submit/Apply/Delete).
 */
export function isSafeAgentClick(label) {
  const clean = String(label || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  return !UNSAFE_CLICK_RE.test(clean);
}

/**
 * Keeps the planner's field actions that can run now, in order: one per known, empty target,
 * no duplicates, no low-confidence guesses, and no more than `limit`. Scroll and done are ignored.
 */
export function selectAgentActions(actions, candidateIds = [], limit = AGENT_MAX_ACTIONS) {
  const allowed = new Set(candidateIds);
  const seen = new Set();
  const queue = [];
  for (const act of Array.isArray(actions) ? actions : []) {
    if (!act || act.confidence === 'low' || !FIELD_ACTIONS.has(act.action)) continue;
    if (!allowed.has(act.targetId) || seen.has(act.targetId)) continue;
    if (act.action !== 'click' && !act.value) continue;
    seen.add(act.targetId);
    queue.push(act);
    if (queue.length >= limit) break;
  }
  return queue;
}

/**
 * Builds a redacted, indexed observation of interactive elements for the agent.
 * Never includes raw HTML or current field values.
 */
export function serializeAgentObservation({ elements = [], pageTitle = '', url = '', step = 1 } = {}) {
  const items = (Array.isArray(elements) ? elements : []).slice(0, 40).map((el, index) => ({
    id: String(el.id || `el-${index + 1}`),
    tag: String(el.tag || '').toLowerCase(),
    type: String(el.type || '').toLowerCase(),
    role: String(el.role || '').toLowerCase(),
    kind: String(el.kind || '').toLowerCase().slice(0, 20),
    label: String(el.label || '').replace(/\s+/g, ' ').trim().slice(0, 180),
    groupLabel: String(el.groupLabel || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    filled: Boolean(el.filled),
    required: Boolean(el.required),
    lastError: String(el.lastError || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    options: Array.isArray(el.options) ? el.options.slice(0, 25).map((o) => String(o).slice(0, 80)) : [],
  }));
  return {
    step: Math.max(1, Number(step) || 1),
    pageTitle: String(pageTitle || '').slice(0, 120),
    url: String(url || '').slice(0, 200),
    elements: items,
  };
}

export function buildAgentPlanPrompt({ observation, profile = {}, job = {}, learned = [] }) {
  const elementLines = (observation?.elements || []).map((el) => {
    const parts = [
      `[${el.id}]`,
      el.kind && `kind=${el.kind}`,
      el.tag || 'control',
      el.type && `type=${el.type}`,
      el.role && `role=${el.role}`,
      `label="${el.label || 'Unlabeled'}"`,
      el.groupLabel && `group="${el.groupLabel}"`,
      el.filled ? 'state=FILLED' : 'state=EMPTY',
      el.required && 'required=true',
      el.lastError && `lastError="${el.lastError}"`,
      el.options?.length && `options=[${el.options.join(' | ')}]`,
    ].filter(Boolean);
    return parts.join(' ');
  }).join('\n');

  const summary = String(profile?.summary || '').slice(0, 500);
  const skills = Array.isArray(profile?.skills) ? profile.skills.slice(0, 20).join(', ') : '';
  const memoryEntries = (Array.isArray(learned) ? learned : [])
    .filter((entry) => entry && entry.label && entry.value)
    .slice(0, 30);
  const memoryLines = memoryEntries.length
    ? `Memory:\n${memoryEntries.map((e, i) => `M${i}: "${String(e.label).slice(0, 120)}" => "${String(e.value).slice(0, 160)}"`).join('\n')}`
    : '';

  return [
    'You are an in-page job application agent. Work through the Elements list strictly in order, top to bottom.',
    'Return ONLY valid JSON: {"actions":[{"action":"fill|select|click","targetId":"el-1","memoryId":"M0","value":"...","confidence":"high|medium|low"}]}',
    `Return at most ${AGENT_MAX_ACTIONS} actions, each for a different targetId, in list order. Skip any element you cannot answer now; it will be shown again. The page is re-checked after each action.`,
    'Rules:',
    '- Never overwrite state=FILLED controls.',
    '- The value must answer the field label only. Never copy the label, a "Label*:" prefix, a heading, or a company/job title into a value unless the label asks for it.',
    '- Never put a person name, email, URL, or sentence into a select or date field.',
    '- kind=text, textarea, or rich-text: use "fill" with the exact answer, in plain text, with no label text.',
    '- kind=date: use YYYY-MM-DD. Use the candidate data only when the label clearly asks for that date.',
    '- kind=select, dropdown, or multi-select: use "select" and copy one value exactly from options=[...]. Never invent an option. For degree or education level, choose the option that matches the candidate highest completed education (for example Bachelor, Master, or High School). If no option fits, omit the action. For multi-select, join options with ", ".',
    '- Never answer a yes/no or choice question with text that is not one of its options.',
    '- If an element has lastError, the previous attempt failed. Choose a different value that matches its options, or omit the action.',
    '- Never click Submit, Apply, Send, Finish, or Delete.',
    '- Never answer demographic, disability, veteran, criminal, salary, sponsorship, visa, or DOB questions unless a matching Memory entry exists.',
    '- First check Memory: if a Memory entry (M0, M1, ...) semantically answers a field, set "memoryId":"M0" and omit "value".',
    '- Never invent candidate facts; if unsure, omit the action or set confidence="low".',
    '- Output JSON only. No explanations.',
    `Job: ${String(job?.title || 'Unknown').slice(0, 120)} at ${String(job?.company || 'Unknown').slice(0, 120)}`,
    summary && `Candidate summary: ${summary}`,
    skills && `Candidate skills: ${skills}`,
    memoryLines,
    `Page step ${observation?.step || 1}: ${observation?.pageTitle || ''}`,
    `Elements:\n${elementLines || '(none)'}`,
  ].filter(Boolean).join('\n');
}

export function parseAgentPlan(rawText, { learned = [] } = {}) {
  const text = String(rawText || '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return [];
  const memoryEntries = (Array.isArray(learned) ? learned : []).filter((e) => e && e.label && e.value);
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed.actions)) return [];
    return parsed.actions
      .filter((item) => item && VALID_ACTIONS.has(String(item.action || '').toLowerCase()))
      .map((item) => {
        let value = item.value !== undefined && item.value !== null ? String(item.value).trim() : '';
        if (typeof item.memoryId === 'string') {
          const idxMatch = item.memoryId.trim().match(/^M(\d+)$/i);
          const idx = idxMatch ? Number(idxMatch[1]) : -1;
          if (idx >= 0 && idx < memoryEntries.length) {
            value = String(memoryEntries[idx].value || '').trim();
          }
        }
        return {
          action: String(item.action).toLowerCase(),
          targetId: String(item.targetId || '').trim(),
          value,
          confidence: normalizeConfidence(item.confidence),
        };
      });
  } catch {
    return [];
  }
}
