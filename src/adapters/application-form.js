// Decides whether an unknown site shows a job application form, so the panel can open on its own.
// The decision is pure (isApplicationPage) and the DOM reader only collects the signals it needs.
import { readJobJsonLd } from './generic.js';
import { isListingPage } from './listings.js';

const MIN_FIELDS = 2;
const JOB_URL = /(job|career|apply|application|recruit|hiring|position|opening|vacanc|requisition|greenhouse|lever|workday|ashby|smartrecruiters|icims|taleo|jobvite|workable)/i;
const JOB_TEXT = /\b(job application|application form|apply for|apply now|careers?|job openings?)\b/i;
const RESUME_FIELD = /resume|\bcv\b|curriculum/i;
const FIELD_SELECTOR = 'input, textarea, select';
const SKIPPED_INPUT_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'search', 'checkbox', 'radio']);

/**
 * @param {{ url: string, title: string, fieldCount: number, hasPassword: boolean, hasResumeField: boolean, hasJobPostingJsonLd: boolean }} signals
 * @returns {boolean}
 */
export function isApplicationPage(signals) {
  // Login and sign-up pages also have many fields, so a password field rules them out.
  if (signals.hasPassword) return false;
  if (signals.fieldCount < 1) return false;
  if (signals.fieldCount < MIN_FIELDS && !JOB_URL.test(signals.url)) return false;
  return signals.hasJobPostingJsonLd || signals.hasResumeField || JOB_URL.test(signals.url) || JOB_TEXT.test(signals.title);
}

function isVisible(element) {
  return element.getClientRects().length > 0;
}

function countFields(doc) {
  return [...doc.querySelectorAll(FIELD_SELECTOR)].filter((element) => {
    if (element.closest('jobmedaddy-panel')) return false;
    if (element.tagName !== 'INPUT') return isVisible(element);
    const type = String(element.type || '').toLowerCase();
    if (SKIPPED_INPUT_TYPES.has(type)) {
      if (type === 'checkbox' || type === 'radio') {
        return Boolean(element.labels?.length || element.closest('label'));
      }
      return false;
    }
    if (!isVisible(element)) return false;
    const nameId = `${element.name || ''} ${element.id || ''} ${element.getAttribute('aria-label') || ''}`;
    if (/honey[-_\s]*pot|honeypot|hidden trap/i.test(nameId)) return false;
    return true;
  }).length;
}

function hasResumeUpload(doc) {
  return [...doc.querySelectorAll('input[type="file"]')].some((input) => {
    const label = input.labels?.[0]?.textContent || '';
    const container = input.closest('label, fieldset, div, section')?.textContent || '';
    return RESUME_FIELD.test(`${input.name} ${input.id} ${input.getAttribute('aria-label') || ''} ${label}`) || RESUME_FIELD.test(container.slice(0, 200));
  });
}

/** Reads the page signals and applies isApplicationPage. Cheap checks run first, so ordinary pages exit early. */
export function looksLikeApplicationPage(location, doc) {
  const fieldCount = countFields(doc);
  if (fieldCount < 1) return false;
  const explicitApplyContext =
    /\/(apply|application)(?:\/|$)/i.test(location.pathname || location.href || '') ||
    JOB_TEXT.test(`${doc.title || ''} ${doc.body?.innerText || ''}`.slice(0, 3000));
  if (fieldCount < MIN_FIELDS && !explicitApplyContext) return false;
  const hasPassword = !!doc.querySelector('input[type="password"]');
  if (hasPassword) return false;
  // Search results with a keyword box are listings, not application forms.
  if (isListingPage(location, doc)) return false;
  return isApplicationPage({
    url: location.href,
    title: doc.title || '',
    fieldCount,
    hasPassword,
    hasResumeField: hasResumeUpload(doc),
    hasJobPostingJsonLd: readJobJsonLd(doc) !== null,
  });
}
