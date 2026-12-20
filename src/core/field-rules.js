import { intentOf } from './intent.js';

// Decides what each application form field should receive. Pure logic, no DOM access.
// Sensitive questions (EEO, pay, work authorization, referral source) are never filled.
const NEVER_FILL = [
  { re: /gender|\bsex\b|pronoun/i, reason: 'demographic question' },
  { re: /\brace\b|ethnic/i, reason: 'demographic question' },
  { re: /veteran|military/i, reason: 'demographic question' },
  { re: /disabilit/i, reason: 'demographic question' },
  { re: /sexual orientation/i, reason: 'demographic question' },
  { re: /salary|compensation|pay expectation|desired pay|wage/i, reason: 'pay question' },
  { re: /hear about|how did you (hear|find)|referral source|where did you (hear|find)/i, reason: 'referral source' },
  { re: /criminal|convicted|felony/i, reason: 'legal question' },
  { re: /date of birth|\bdob\b|social security|\bssn\b|national id/i, reason: 'personal identifier' },
  { re: /visa|sponsorship|work authori[sz]ation|authori[sz]ed to work|eligib(le|ility) to work/i, reason: 'work authorization' },
  { re: /password|captcha/i, reason: 'security field' },
];

// Matched against normalized text (see normalizeLabel), so the anchors below see plain words, e.g. "first name".
// Repeated sections (several "Company" or "School" fields) are handled by the autofill loop, not here.
export const PROFILE_RULES = [
  { key: 'firstName', re: /first\s*name|given\s*name|^first$/ },
  { key: 'lastName', re: /last\s*name|family\s*name|surname|^last$/ },
  { key: 'fullName', re: /^((full|legal|your)\s+)?name$/ },
  { key: 'email', re: /e\s?mail/ },
  { key: 'phone', re: /phone|mobile|telephone/ },
  { key: 'linkedin', re: /linkedin/ },
  { key: 'github', re: /github/ },
  { key: 'website', re: /website|portfolio|personal (site|url)/ },
  { key: 'location', re: /^(current\s+)?(city|location)\b|where are you (based|located)/ },
  { key: 'company', re: /(current|most recent|present) (company|employer)|^(company|employer)( name)?$/ },
  { key: 'title', re: /(current|most recent|present) (job )?(title|role)|^(current )?(job )?title$/ },
  { key: 'school', re: /^school\b|university|college/ },
  { key: 'degree', re: /^(highest )?degree( (type|level|name))?$/ },
  { key: 'graduationYear', re: /graduation year|year of graduation|grad(uation)? (date|year)/ },
];

/** Profile keys that describe one history entry. A second field with the same key is not filled from the same entry. */
export const REPEATABLE_KEYS = new Set(['company', 'title', 'school', 'degree', 'graduationYear']);

/** Lowercases, drops "*", ":" and brackets, and turns "_" and "-" into spaces, so "first_name" reads as "first name". */
export function normalizeLabel(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\b(optional|required)\b/g, ' ')
    .replace(/[*:?()[\]]/g, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const AUTOCOMPLETE_KEYS = {
  'given-name': 'firstName',
  'family-name': 'lastName',
  name: 'fullName',
  email: 'email',
  tel: 'phone',
  'address-level2': 'location',
  organization: 'company',
  'organization-title': 'title',
};

export const ESSAY_RE = /why (do you want|are you interested|us|this company|do you want to work|should we)|interested in (this|working)|tell us (about|why)|about yourself|cover letter|additional information/i;

/**
 * Classifies a form control. The label is checked first; the field name is only a fallback.
 * @param {{label?: string, name?: string, type?: string, tag?: string, autocomplete?: string}} field
 * @returns {{kind: 'profile', key: string} | {kind: 'resume'} | {kind: 'essay'} | {kind: 'skip', reason: string} | null}
 */
export function classifyField(field) {
  const label = normalizeLabel(field.label);
  const name = normalizeLabel(field.name);
  const type = String(field.type || '').toLowerCase();
  const tag = String(field.tag || '').toLowerCase();

  if (type === 'file') {
    return /resume|\bcv\b/.test(label) || /resume|\bcv\b/.test(name) ? { kind: 'resume' } : null;
  }

  const blocked = findBlocked(label) || findBlocked(name);
  if (blocked) return { kind: 'skip', reason: blocked.reason };

  if (tag === 'textarea' || tag === 'input') {
    if (intentOf(label) === 'intro' || intentOf(name) === 'intro') return { kind: 'profile', key: 'summary' };
  }

  if (tag === 'textarea' && (ESSAY_RE.test(label) || ESSAY_RE.test(name))) return { kind: 'essay' };

  const auto = AUTOCOMPLETE_KEYS[String(field.autocomplete || '').toLowerCase()];
  if (auto) return { kind: 'profile', key: auto };

  const rule = findRule(label) || findRule(name);
  if (rule) return { kind: 'profile', key: rule.key };

  return null;
}

function findBlocked(text) {
  return text ? NEVER_FILL.find((rule) => rule.re.test(text)) : undefined;
}

function findRule(text) {
  return text ? PROFILE_RULES.find((candidate) => candidate.re.test(text)) : undefined;
}

/** Returns the profile value for a key, or '' when the profile has nothing for it. */
export function profileValue(profile, key) {
  const contact = profile.contact || {};
  const firstJob = (profile.experience || [])[0] || {};
  const firstSchool = (profile.education || [])[0] || {};
  const values = {
    firstName: contact.firstName,
    lastName: contact.lastName,
    fullName: contact.fullName,
    email: contact.email,
    phone: contact.phone,
    linkedin: contact.linkedin,
    github: contact.github,
    website: contact.website,
    location: contact.location,
    company: firstJob.company,
    title: firstJob.title,
    school: firstSchool.school,
    degree: firstSchool.degree,
    graduationYear: firstSchool.graduationYear,
    summary: profile.summary,
  };
  return String(values[key] || '').trim();
}
