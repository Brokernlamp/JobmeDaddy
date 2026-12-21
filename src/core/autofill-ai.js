import { retrieveRelevantContext } from './autofill-rag.js';

export function normalizeAutofillCacheKey(field) {
  const label = String(field?.label || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const name = String(field?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const options = Array.isArray(field?.options)
    ? field.options.map((option) => String(option || '').toLowerCase().trim()).filter(Boolean).slice(0, 40).join('|')
    : '';
  return [label, name, options].filter(Boolean).join('::');
}

export function buildAutofillBatchPrompt({ profile, job, fields = [], learned = [] }) {
  const usableFields = (Array.isArray(fields) ? fields : [])
    .filter((field) => field?.id && field?.label)
    .slice(0, 20);
  const relevantProfile = [
    profile?.summary && `Summary: ${profile.summary}`,
    profile?.contact && `Contact: ${Object.entries(profile.contact).filter(([, value]) => value).map(([key, value]) => `${key}=${value}`).join(', ')}`,
    Array.isArray(profile?.experience) && `Experience: ${profile.experience.slice(0, 3).map((item) => [item.title, item.company].filter(Boolean).join(' at ')).join('; ')}`,
    Array.isArray(profile?.education) && `Education: ${profile.education.slice(0, 3).map((item) => [item.degree, item.field, item.school].filter(Boolean).join(', ')).join('; ')}`,
    Array.isArray(profile?.skills) && `Skills: ${profile.skills.slice(0, 40).join(', ')}`,
  ].filter(Boolean).join('\n');

  const fieldList = usableFields.map((field, index) => {
    const options = Array.isArray(field.options) && field.options.length
      ? `; options=[${field.options.slice(0, 40).join(' | ')}]`
      : '';
    return `${index + 1}. id="${field.id}" question="${String(field.label).slice(0, 180)}"${options}`;
  }).join('\n');

  return [
    'Answer multiple job application questions from the candidate facts below.',
    'Return ONLY valid JSON: {"answers":[{"id":"field id","answer":"answer"}]}',
    'Use no invented facts. Keep text answers short. Return "" when no trustworthy answer exists.',
    'Never answer demographic, disability, veteran, criminal, salary, sponsorship, visa, referral, password, DOB or social-security questions.',
    `Job: ${job?.title || 'Unknown'} at ${job?.company || 'Unknown company'}`,
    relevantProfile ? `Candidate:\n${relevantProfile}` : '',
    (learned || []).filter((entry) => entry?.confirmed && entry?.value).slice(0, 12)
      .map((entry) => `Saved answer: ${entry.label || 'Answer'}=${entry.value}`).join('\n'),
    `Fields:\n${fieldList}`,
  ].filter(Boolean).join('\n');
}

export function parseAutofillBatchAnswer(rawText) {
  const text = String(rawText || '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return {};
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed.answers)) return {};
    return Object.fromEntries(
      parsed.answers
        .filter((item) => item && typeof item.id === 'string')
        .map((item) => [item.id, String(item.answer || '').trim()])
        .filter(([, answer]) => answer),
    );
  } catch {
    return {};
  }
}

export function buildAutofillAnswerPrompt({ profile, job, field, learned = [] }) {
  const relevant = retrieveRelevantContext({ profile, job, field, learned }, { limit: 6, maxChars: 3600 });
  const contextText = relevant
    .map((chunk) => `[${chunk.source}] ${chunk.text}`)
    .join('\n');

  return [
    'You help fill a job application for the candidate described below.',
    'Return ONLY valid JSON: {"answer":"..."}.',
    'Use only facts present in the profile or clearly implied by the job title. Never invent a value.',
    'Never answer demographic, disability, veteran, criminal, salary, sponsorship, visa, referral, password, DOB or social-security questions.',
    'If there is no trustworthy answer, return {"answer":""}.',
    `Job: ${job?.title || 'Unknown'} at ${job?.company || 'Unknown company'}`,
    `Question label: ${field?.label || 'Unknown'}`,
    `Control type: ${field?.type || field?.tag || 'text'}`,
    field?.options?.length ? `Available options: ${field.options.join(' | ')}` : '',
    contextText ? `Relevant retrieved context:\n${contextText}` : 'Relevant retrieved context: not available',
  ].filter(Boolean).join('\n');
}

export function parseAutofillAnswer(rawText) {
  const text = String(rawText || '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return '';
  try {
    const parsed = JSON.parse(match[0]);
    return String(parsed.answer || '').trim();
  } catch {
    return '';
  }
}
