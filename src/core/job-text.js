// Turns raw job posting text into requirements, nice-to-haves, responsibilities, years and salary.
const BULLET_RE = /^\s*(?:[•●▪◦·➢➤»*–—]|-(?=\s)|\u2022)\s*/;

const HEADINGS = [
  {
    key: 'niceToHave',
    re: /^(nice[- ]to[- ]have|preferred( qualifications| skills| experience)?|bonus( points)?|plus(es)?|good to have|additional qualifications|extra credit)\s*$/i,
  },
  {
    key: 'requirements',
    re: /^(minimum( qualifications)?|basic( qualifications)?|required( qualifications| skills)?|must[- ]haves?|skills|key skills|core skills|technical skills|required skills|essential skills|what (you|we)(’|')?ll need|what you bring|qualifications|requirements|what we(’|')?re looking for|your (background|profile|skills)|who you are|you have|about you|what you('|’)ll need)\s*$/i,
  },
  {
    key: 'responsibilities',
    re: /^(responsibilities|(key |job |main )?roles? (and|&) responsibilities|job responsibilities|key duties|what you(’|')?ll (do|be doing)|what you will do|your role|the role|key responsibilities|day[- ]to[- ]day|about the role|role overview|the opportunity)\s*:?\s*$/i,
  },
];

const MUST_HAVE_RE = /\b(must|required|requirements?|you have|experience (with|in)|proficien(t|cy))\b/i;

function stripBullet(line) {
  return line.replace(BULLET_RE, '').trim();
}

function headingKey(line) {
  const text = line.replace(/[:#*_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || text.length > 60 || BULLET_RE.test(line)) return null;
  const match = HEADINGS.find((heading) => heading.re.test(text));
  return match ? match.key : null;
}

/** Largest "N years" figure that appears near the word "experience". Returns null when none found. */
export function extractYearsRequired(text) {
  const found = [];
  const re = /(\d{1,2})(?:\s*(?:-|–|to)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b/gi;
  let match;
  while ((match = re.exec(text)) !== null) {
    const window = text.slice(Math.max(0, match.index - 60), match.index + match[0].length + 60);
    if (/experience/i.test(window)) found.push(Number(match[1]));
  }
  return found.length ? Math.max(...found) : null;
}

/** First salary-like figure, e.g. "$120,000 - $150,000" or "$120k-$150k". Empty string when none. */
export function extractSalary(text) {
  const match = String(text || '').match(
    /\$\s?\d{2,3}(?:,\d{3}|k|K)?(?:\s*(?:-|–|to)\s*\$?\s?\d{2,3}(?:,\d{3}|k|K)?)?/,
  );
  return match ? match[0].replace(/\s+/g, ' ').trim() : '';
}

/**
 * @param {string} text Plain job description text, one item per line where possible.
 * @returns {{description: string, requirements: string[], niceToHave: string[], responsibilities: string[], yearsRequired: number|null, salary: string}}
 */
export function parseJobText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const sections = { description: [], requirements: [], niceToHave: [], responsibilities: [] };
  let current = 'description';

  for (const line of lines) {
    const key = headingKey(line);
    if (key) {
      current = key;
      continue;
    }
    const cleaned = stripBullet(line);
    if (cleaned.length >= 4) sections[current].push(cleaned);
  }

  // Pages without clear headings: take the lines that read like requirements.
  if (sections.requirements.length === 0) {
    sections.requirements = sections.description.filter((line) => MUST_HAVE_RE.test(line));
  }

  const requirementText = sections.requirements.join('\n');
  const yearsRequired = extractYearsRequired(requirementText) ?? extractYearsRequired(lines.join('\n'));

  return {
    description: sections.description.join('\n'),
    requirements: sections.requirements,
    niceToHave: sections.niceToHave,
    responsibilities: sections.responsibilities,
    yearsRequired,
    salary: extractSalary(lines.join('\n')),
  };
}
