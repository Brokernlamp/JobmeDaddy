import { buildKnowledgeBase, currentRole, highestEducation, skillExperience } from './knowledge.js';
import { knowledgeToChunks } from './resume-knowledge.js';

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function tokenize(text) {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+.#/-]+/gu, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function addChunk(chunks, source, text) {
  const clean = cleanText(text);
  if (clean) chunks.push({ source, text: clean.slice(0, 1200) });
}

/** Reasoned facts derived from the resume: current role, total years, highest degree, and years per listed skill. */
function structuredFacts(profile) {
  if (!profile || typeof profile !== 'object') return '';
  try {
    const kb = buildKnowledgeBase(profile);
    const lines = [];
    const current = currentRole(kb);
    if (current.role) lines.push(`Current role: ${current.role.title || ''} at ${current.role.company || ''}`.trim());
    if (kb.totalYears) lines.push(`Total years of experience: ${kb.totalYears}`);
    const edu = highestEducation(kb);
    if (edu.education?.degree) lines.push(`Highest education: ${edu.education.degree}${edu.education.school ? ` from ${edu.education.school}` : ''}`);
    const skills = Array.isArray(profile.skills) ? profile.skills.slice(0, 40) : [];
    for (const skill of skills) {
      const exp = skillExperience(kb, skill);
      if (exp.years) lines.push(`Years of ${exp.skill}: ${exp.years}`);
    }
    return lines.join('\n');
  } catch {
    return '';
  }
}

export function buildAutofillCorpus({ profile, job, field, learned = [] }) {
  const chunks = [];
  const contact = profile?.contact || {};

  // LLM-extracted resume knowledge (status-tagged) is indexed first when present; the regex fields below remain as fallback.
  for (const chunk of knowledgeToChunks(profile?.knowledge)) chunks.push(chunk);

  for (const [key, label] of [
    ['fullName', 'Full name'],
    ['email', 'Email'],
    ['phone', 'Phone'],
    ['location', 'Location'],
    ['linkedin', 'LinkedIn'],
    ['github', 'GitHub'],
    ['website', 'Website'],
  ]) {
    addChunk(chunks, `candidate.contact.${key}`, contact[key] && `${label}: ${contact[key]}`);
  }
  addChunk(chunks, 'candidate.summary', profile?.summary);

  for (const entry of Array.isArray(profile?.experience) ? profile.experience : []) {
    addChunk(chunks, 'candidate.experience', [
      'Experience responsibilities:',
      entry.title && `Title: ${entry.title}`,
      entry.company && `Company: ${entry.company}`,
      entry.startDate && `Start: ${entry.startDate}`,
      entry.endDate && `End: ${entry.current ? 'Present' : entry.endDate}`,
      Array.isArray(entry.bullets) ? entry.bullets.join('\n') : '',
    ].filter(Boolean).join('\n'));
  }

  for (const entry of Array.isArray(profile?.education) ? profile.education : []) {
    addChunk(chunks, 'candidate.education', [
      entry.degree && `Degree: ${entry.degree}`,
      entry.field && `Field: ${entry.field}`,
      entry.school && `School: ${entry.school}`,
      entry.graduationYear && `Graduation: ${entry.graduationYear}`,
      entry.gpa && `GPA: ${entry.gpa}`,
    ].filter(Boolean).join('\n'));
  }

  addChunk(chunks, 'candidate.skills', Array.isArray(profile?.skills) ? `Skills: ${profile.skills.join(', ')}` : '');
  addChunk(chunks, 'candidate.detected_skills', Array.isArray(profile?.detectedSkills) ? `Detected skills: ${profile.detectedSkills.join(', ')}` : '');
  addChunk(chunks, 'candidate.certifications', Array.isArray(profile?.certifications) ? `Certifications: ${profile.certifications.join('\n')}` : '');
  addChunk(chunks, 'candidate.projects', Array.isArray(profile?.projects) ? `Projects: ${profile.projects.join('\n')}` : '');
  addChunk(chunks, 'candidate.structured_facts', structuredFacts(profile));

  addChunk(chunks, 'job', [
    job?.title && `Job title: ${job.title}`,
    job?.company && `Company: ${job.company}`,
  ].filter(Boolean).join('\n'));
  addChunk(chunks, 'job.description', job?.pageText || job?.description);
  addChunk(chunks, 'job.requirements', Array.isArray(job?.requirements) ? job.requirements.join('\n') : '');
  addChunk(chunks, 'job.responsibilities', Array.isArray(job?.responsibilities) ? job.responsibilities.join('\n') : '');

  for (const entry of (learned || []).filter((item) => item?.confirmed && item.value)) {
    addChunk(chunks, 'candidate.confirmed_answer', `${entry.label || 'Saved answer'}: ${entry.value}`);
  }

  addChunk(chunks, 'form.question', [
    field?.label && `Question: ${field.label}`,
    field?.name && `Field name: ${field.name}`,
    field?.context && `Nearby DOM text: ${field.context}`,
  ].filter(Boolean).join('\n'));
  if (Array.isArray(field?.options) && field.options.length) {
    addChunk(chunks, 'form.available_options', field.options.slice(0, 80).join('\n'));
  }

  return chunks;
}

function bm25Score(queryTokens, documentTokens, averageLength, documentFrequency, documentCount) {
  const k1 = 1.2;
  const b = 0.75;
  const frequencies = new Map();
  for (const token of documentTokens) frequencies.set(token, (frequencies.get(token) || 0) + 1);
  let score = 0;
  for (const token of new Set(queryTokens)) {
    const frequency = frequencies.get(token) || 0;
    if (!frequency) continue;
    const df = documentFrequency.get(token) || 0;
    const idf = Math.log(1 + ((documentCount - df + 0.5) / (df + 0.5)));
    const normalizedLength = documentTokens.length / Math.max(1, averageLength);
    score += idf * ((frequency * (k1 + 1)) / (frequency + k1 * (1 - b + b * normalizedLength)));
  }
  return score;
}

export function retrieveRelevantContext(input, { limit = 6, maxChars = 3600 } = {}) {
  const chunks = buildAutofillCorpus(input);
  if (!chunks.length) return [];

  const queryText = [
    input?.field?.label,
    input?.field?.name,
    input?.field?.context,
  ].filter(Boolean).join(' ');
  const queryTokens = tokenize(queryText);

  const tokenized = chunks.map((chunk) => tokenize(chunk.text));
  const averageLength =
    tokenized.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(1, tokenized.length);
  const documentFrequency = new Map();
  for (const tokens of tokenized) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  const ranked = chunks
    .map((chunk, index) => ({
      ...chunk,
      score: bm25Score(queryTokens, tokenized[index], averageLength, documentFrequency, chunks.length),
    }))
    .sort((a, b) => b.score - a.score);

  const selected = [];
  let chars = 0;
  for (const chunk of ranked) {
    if (chunk.score <= 0) continue;
    if (chars + chunk.text.length > maxChars) continue;
    selected.push({ source: chunk.source, text: chunk.text, score: Number(chunk.score.toFixed(3)) });
    chars += chunk.text.length;
    if (selected.length >= limit) break;
  }
  return selected;
}
