import { retrieveRelevantContext } from './autofill-rag.js';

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
