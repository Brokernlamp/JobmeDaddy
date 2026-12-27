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

// Freshness values Naukri accepts for the jobAge query parameter (days posted).
export const NAUKRI_JOB_AGE_DAYS = ['1', '3', '7', '15', '30'];
export const NAUKRI_EXPERIENCE_YEARS = Array.from({ length: 31 }, (_, years) => String(years));

const isJobAge = (value) => NAUKRI_JOB_AGE_DAYS.includes(value);
const isExperience = (value) => NAUKRI_EXPERIENCE_YEARS.includes(value);

/** The value of a Naukri query parameter when it passes isValid, otherwise ''. */
function naukriParamFromUrl(href, key, isValid) {
  try {
    const value = new URL(href).searchParams.get(key) || '';
    return isValid(value) ? value : '';
  } catch {
    return '';
  }
}

/**
 * Returns the URL with one query parameter set, or removed when the value is not valid (for example '' for "any").
 * Other query parameters keep their original encoding.
 */
function naukriUrlWithParam(href, key, value, isValid) {
  const url = new URL(href);
  const parts = url.search
    .replace(/^\?/, '')
    .split('&')
    .filter((part) => part && !part.startsWith(`${key}=`));
  if (isValid(value)) parts.push(`${key}=${value}`);
  url.search = parts.join('&');
  return url.href;
}

/** The jobAge value in a Naukri URL (for example "7"), or '' when there is no valid freshness filter. */
export function naukriJobAgeFromUrl(href) {
  return naukriParamFromUrl(href, 'jobAge', isJobAge);
}

/** Returns the URL with jobAge set to the given day count, or removed for '' (any time). */
export function naukriUrlWithJobAge(href, days) {
  return naukriUrlWithParam(href, 'jobAge', String(days), isJobAge);
}

/** The experience value in a Naukri URL (for example "2"), or '' when there is no experience filter. */
export function naukriExperienceFromUrl(href) {
  return naukriParamFromUrl(href, 'experience', isExperience);
}

/** Returns the URL with experience set to the given years (0 to 30), or removed for '' (any experience). */
export function naukriUrlWithExperience(href, years) {
  return naukriUrlWithParam(href, 'experience', String(years), isExperience);
}
