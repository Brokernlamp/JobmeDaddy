// Pure Naukri detection helpers for drawer collision and automatic application tracking.
// No DOM or chrome access, so it runs under Node tests.

const NAUKRI_HOST = /(^|\.)naukri\.com$/i;
const APPLY_BUTTON_TEXT = /^(apply(\s+on\s+company\s+(site|website))?|quick\s+apply)$/i;
const APPLY_ERROR_TEXT = /(your\s+application\s+was\s+not\s+accepted|incomplete\s+information|answer\s+all\s+mandatory\s+questions)/i;
const APPLIED_SUCCESS_TEXT = /(you\s+have\s+successfully\s+applied|successfully\s+applied|application\s+sent|applied\s+successfully)/i;
const EXACT_APPLIED_BADGE = /^applied(\s+on\s+.+)?$/i;

export function isNaukriHost(hostname) {
  return NAUKRI_HOST.test(String(hostname || '').trim());
}

export function isNaukriApplyButtonText(text) {
  return APPLY_BUTTON_TEXT.test(String(text || '').replace(/\s+/g, ' ').trim());
}

export function isNaukriExternalApplyText(text) {
  return /^apply\s+on\s+company\s+(site|website)$/i.test(String(text || '').replace(/\s+/g, ' ').trim());
}

export function isNaukriApplyError(text) {
  return APPLY_ERROR_TEXT.test(String(text || ''));
}

export function isNaukriAppliedSuccess(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || isNaukriApplyError(clean)) return false;
  return APPLIED_SUCCESS_TEXT.test(clean) || EXACT_APPLIED_BADGE.test(clean);
}

/**
 * Heuristic to identify Naukri's right-docked apply/chatbot drawer so our side panel can step aside.
 */
export function isNaukriDrawerCandidate({
  className = '',
  id = '',
  hasInteractiveControl = false,
  isRightDocked = false,
}) {
  if (!isRightDocked || !hasInteractiveControl) return false;
  const hook = `${className} ${id}`;
  return /(chat|chatbot|drawer|apply|questionnaire|csm|eapp)/i.test(hook);
}

/**
 * Collapse our panel only when Naukri's drawer opens during an apply flow the user started.
 * A drawer that was already open, or no apply flow, never closes a panel the user opened.
 */
export function shouldCollapseForDrawer({ drawerVisible = false, drawerWasVisible = false, applyFlowActive = false }) {
  return drawerVisible && !drawerWasVisible && applyFlowActive;
}
