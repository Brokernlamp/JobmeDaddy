import { normalizeConfidence } from './autofill-ai.js';

const UNSAFE_CLICK_RE = /\b(submit|apply|send|finish|complete|confirm|delete|remove|cancel)\b/i;
const VALID_ACTIONS = new Set(['fill', 'select', 'click', 'scroll', 'done']);

/**
 * Returns true only when clicking a button/control is safe (never Submit/Apply/Delete).
 */
export function isSafeAgentClick(label) {
  const clean = String(label || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  return !UNSAFE_CLICK_RE.test(clean);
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
    label: String(el.label || '').replace(/\s+/g, ' ').trim().slice(0, 180),
    groupLabel: String(el.groupLabel || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    filled: Boolean(el.filled),
    required: Boolean(el.required),
    options: Array.isArray(el.options) ? el.options.slice(0, 25).map((o) => String(o).slice(0, 80)) : [],
  }));
  return {
    step: Math.max(1, Number(step) || 1),
    pageTitle: String(pageTitle || '').slice(0, 120),
    url: String(url || '').slice(0, 200),
    elements: items,
  };
}

export function buildAgentPlanPrompt({ observation, profile = {}, job = {} }) {
  const elementLines = (observation?.elements || []).map((el) => {
    const parts = [
      `[${el.id}]`,
      el.tag || 'control',
      el.type && `type=${el.type}`,
      el.role && `role=${el.role}`,
      `label="${el.label || 'Unlabeled'}"`,
      el.groupLabel && `group="${el.groupLabel}"`,
      el.filled ? 'state=FILLED' : 'state=EMPTY',
      el.required && 'required=true',
      el.options?.length && `options=[${el.options.join(' | ')}]`,
    ].filter(Boolean);
    return parts.join(' ');
  }).join('\n');

  const summary = String(profile?.summary || '').slice(0, 500);
  const skills = Array.isArray(profile?.skills) ? profile.skills.slice(0, 20).join(', ') : '';

  return [
    'You are an in-page job application agent. Observe the indexed controls and plan the next safe actions.',
    'Return ONLY valid JSON: {"actions":[{"action":"fill|select|click|scroll|done","targetId":"el-1","value":"...","confidence":"high|medium|low"}]}',
    'Rules:',
    '- Never overwrite state=FILLED controls.',
    '- Never click Submit, Apply, Send, Finish, or Delete.',
    '- Never answer demographic, disability, veteran, criminal, salary, sponsorship, visa, or DOB questions.',
    '- Never invent candidate facts; if unsure, omit the action or set confidence="low".',
    `Job: ${String(job?.title || 'Unknown').slice(0, 120)} at ${String(job?.company || 'Unknown').slice(0, 120)}`,
    summary && `Candidate summary: ${summary}`,
    skills && `Candidate skills: ${skills}`,
    `Page step ${observation?.step || 1}: ${observation?.pageTitle || ''}`,
    `Elements:\n${elementLines || '(none)'}`,
  ].filter(Boolean).join('\n');
}

export function parseAgentPlan(rawText) {
  const text = String(rawText || '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed.actions)) return [];
    return parsed.actions
      .filter((item) => item && VALID_ACTIONS.has(String(item.action || '').toLowerCase()))
      .map((item) => ({
        action: String(item.action).toLowerCase(),
        targetId: String(item.targetId || '').trim(),
        value: item.value !== undefined && item.value !== null ? String(item.value).trim() : '',
        confidence: normalizeConfidence(item.confidence),
      }));
  } catch {
    return [];
  }
}
