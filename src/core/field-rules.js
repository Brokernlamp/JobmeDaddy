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
  { re: /social security|\bssn\b|national id/i, reason: 'personal identifier' },
  { re: /visa|sponsorship|work authori[sz]ation|authori[sz]ed to work|eligib(le|ility) to work/i, reason: 'work authorization' },
  { re: /password|captcha/i, reason: 'security field' },
  { re: /terms and conditions|privacy (policy|notice)|consent|agreement|attest|declaration/i, reason: 'legal agreement' },
  { re: /\bhoney[-_\s]*pot\b|\bhoneypot\b|hidden trap/i, reason: 'hidden trap field' },
];

/** Date of birth labels. Also used to recognise calendar inputs that carry no other date hint. */
export const DOB_LABEL_RE = /date of birth|\bdob\b|birth ?date|birthday/i;

// Matched against normalized text (see normalizeLabel), so the anchors below see plain words, e.g. "first name".
// Repeated sections (several "Company" or "School" fields) are handled by the autofill loop, not here.
export const PROFILE_RULES = [
  { key: 'firstName', re: /first\s*name|given\s*name|^first$/ },
  { key: 'lastName', re: /last\s*name|family\s*name|surname|^last$/ },
  { key: 'fullName', re: /\b(full|legal)\s+name\b|^((your)\s+)?name$/ },
  { key: 'email', re: /e\s?mail/ },
  { key: 'phone', re: /phone|mobile|telephone/ },
  { key: 'linkedin', re: /linkedin/ },
  { key: 'github', re: /github/ },
  { key: 'website', re: /website|portfolio|personal (site|url)/ },
  { key: 'location', re: /^(current\s+)?(city|location)\b|where are you (based|located)/ },
  { key: 'address', re: /\b(street|mailing|home)\s*(address)\b|^address\b|^address line\b/i },
  { key: 'postalCode', re: /\b(postal|zip)(\s*code)?\b|^zip$/i },
  { key: 'state', re: /^(state|province|region)\b|state or province/i },
  { key: 'country', re: /^country\b|country of (residence|location)/i },
  { key: 'company', re: /(current|most recent|present) (company|employer)|^(company|employer)( name)?$/ },
  { key: 'previousCompany', re: /(previous|former|past)\s+(company|employer)/ },
  { key: 'title', re: /(current|most recent|present) (job )?(title|role)|^(current )?(job )?title$/ },
  { key: 'school', re: /^school\b|university|college|institute attended/ },
  { key: 'degree', re: /^(highest )?degree( (type|level|name))?$|education level|level of education|highest level of education/ },
  { key: 'field', re: /field of study|major|area of study/ },
  { key: 'graduationYear', re: /graduation year|year of graduation|grad(uation)? (date|year)/ },
  { key: 'yearsExperience', re: /\byears?( of)? experience\b|total experience|experience (years|level)\b/ },
  { key: 'dateOfBirth', re: DOB_LABEL_RE },
  { key: 'skills', re: /\b(skills|technologies|technical expertise)\b/ },
];

/** Profile keys that describe one history entry. A second field with the same key is not filled from the same entry. */
export const REPEATABLE_KEYS = new Set(['company', 'title', 'school', 'degree', 'field', 'graduationYear']);

/** How many saved entries a repeated key can use. Work keys read experience, education keys read education. */
export function repeatableEntryCount(profile, key) {
  const safeProfile = profile && typeof profile === 'object' ? profile : {};
  const list = ['company', 'title'].includes(key) ? safeProfile.experience : safeProfile.education;
  return Array.isArray(list) ? list.length : 0;
}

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
export function profileValue(profile, key, index = 0) {
  const safeProfile = profile && typeof profile === 'object' ? profile : {};
  const contact = safeProfile.contact || {};
  const experience = Array.isArray(safeProfile.experience) ? safeProfile.experience : [];
  const education = Array.isArray(safeProfile.education) ? safeProfile.education : [];
  const job = experience[Math.max(0, Number(index) || 0)] || {};
  const school = education[Math.max(0, Number(index) || 0)] || {};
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
    address: contact.address,
    dateOfBirth: contact.dateOfBirth,
    postalCode: contact.postalCode || contact.zip,
    state: contact.state,
    country: contact.country,
    previousCompany: '',
    company: job.company,
    title: job.title,
    school: school.school,
    degree: school.degree,
    field: school.field,
    graduationYear: school.graduationYear,
    yearsExperience: safeProfile.yearsOfExperience,
    skills: [
      ...new Set([
        ...(Array.isArray(safeProfile.skills) ? safeProfile.skills : []),
        ...(Array.isArray(safeProfile.detectedSkills) ? safeProfile.detectedSkills : []),
      ]),
    ].join(', '),
    summary: safeProfile.summary,
  };
  return String(values[key] || '').trim();
}
