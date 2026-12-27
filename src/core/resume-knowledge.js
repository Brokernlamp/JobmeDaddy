// Validates the LLM's resume-knowledge JSON and turns each fact into a provenance-tagged retrieval chunk.
// Facts with status "unknown" and sensitive fields are never turned into chunks.

const SENSITIVE_FIELDS = /(visa|sponsor|authori[sz]ation|salary|dateOfBirth|birth|gender|ethnic|disab|veteran|criminal|reference|relocat)/i;
const USABLE_STATUS = new Set(['explicit', 'derived']);

/** Parses model output. Returns null when the text is not a JSON object, so callers fall back to the regex parser. */
export function parseKnowledgeJson(raw) {
  const text = String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function usable(entry) {
  return entry && typeof entry === 'object' && USABLE_STATUS.has(entry.status);
}

function line(label, value) {
  return value ? `${label}: ${value}` : '';
}

/**
 * @param {object} knowledge output of parseKnowledgeJson
 * @returns {{source: string, text: string}[]}
 */
export function knowledgeToChunks(knowledge) {
  if (!knowledge || typeof knowledge !== 'object') return [];
  const chunks = [];
  const add = (source, parts) => {
    const text = parts.filter(Boolean).join('\n');
    if (text) chunks.push({ source, text: `${text}\n(provenance: resume knowledge)` });
  };

  for (const entry of Array.isArray(knowledge.experience) ? knowledge.experience : []) {
    if (!usable(entry)) continue;
    add('resume.knowledge.experience', [
      line('Role', entry.title),
      line('Company', entry.company),
      line('Dates', entry.dateText || [entry.startDate, entry.endDate].filter(Boolean).join(' to ')),
      Array.isArray(entry.bullets) && entry.bullets.length ? `Duties and achievements:\n${entry.bullets.join('\n')}` : '',
    ]);
  }

  for (const entry of Array.isArray(knowledge.education) ? knowledge.education : []) {
    if (!usable(entry)) continue;
    add('resume.knowledge.education', [
      line('Degree', entry.degree),
      line('Field', entry.field),
      line('School', entry.school),
      line('Dates', entry.dateText || [entry.startDate, entry.endDate].filter(Boolean).join(' to ')),
    ]);
  }

  const skills = knowledge.skills && typeof knowledge.skills === 'object' ? knowledge.skills : {};
  const skillLines = Object.entries(skills)
    .filter(([key]) => !SENSITIVE_FIELDS.test(key))
    .map(([key, list]) => (Array.isArray(list) && list.length ? `${key}: ${list.join(', ')}` : ''));
  add('resume.knowledge.skills', [skillLines.filter(Boolean).join('\n')]);

  const derived = knowledge.derived && typeof knowledge.derived === 'object' ? knowledge.derived : {};
  add('resume.knowledge.derived', [
    derived.totalYearsExperience != null ? `Total years of experience: ${derived.totalYearsExperience}` : '',
    line('Current role', derived.currentRole),
  ]);

  return chunks;
}
