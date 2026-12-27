// Turns resume plain text into a structured profile.
// Works on line-preserved text (PDF and DOCX extractors keep one line per visual line).
import { parseDateRange, stripDateRange, totalYearsFromRanges } from './dates.js';
import { extractSkills } from './skills.js';

const SECTION_MATCHERS = [
  { key: 'summary', re: /^(professional\s+|career\s+)?(summary|profile|objective|about( me)?|career objective|professional profile)$/i },
  { key: 'experience', re: /^(professional\s+|work\s+|relevant\s+)?(experience|employment( history)?|work history|career history)$/i },
  { key: 'education', re: /^(education|academic( background)?|education and training|academic history)$/i },
  {
    key: 'skills',
    re: /^(technical\s+|core\s+|key\s+|programming\s+)?(skills|competencies|technologies|tech stack|tools( and technologies)?|technical skills|skills (&|and) (tools|expertise))$/i,
  },
  { key: 'certifications', re: /^(certifications?|licenses?( and certifications)?|certificates|licenses (&|and) certifications)$/i },
  { key: 'projects', re: /^(projects?|personal projects|side projects|selected projects)$/i },
];

const BULLET_RE = /^\s*(?:[•●▪◦·➢➤»*–—]|-(?=\s)|\u2022)\s*/;
const TITLE_KEYWORDS_RE =
  /\b(engineer|developer|manager|analyst|designer|lead|intern|director|consultant|architect|specialist|scientist|coordinator|administrator|associate|head|president|founder|officer|assistant|programmer|researcher|tester|technician|representative|executive|vp|cto|ceo|cfo|advisor|teacher|nurse|accountant|writer|editor|marketer|sales)\b/i;
const SCHOOL_RE = /\b(university|college|institute|school|academy|polytechnic|conservatory)\b/i;
const DEGREE_RE =
  /\b(bachelor|master|ph\.?\s?d|doctorate|associate|diploma|mba|b\.?\s?s\.?c?|b\.?\s?a\.?|m\.?\s?s\.?c?|m\.?\s?a\.?|b\.?\s?e\.?|b\.?\s?tech|m\.?\s?tech|bsc|msc)\b/i;

/** Returns the section key for a heading line, or null when the line is ordinary content. */
function headingKey(line) {
  const text = line.replace(/[:#*_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || text.length > 45 || /[.!?]$/.test(text)) return null;
  const match = SECTION_MATCHERS.find((matcher) => matcher.re.test(text));
  return match ? match.key : null;
}

function splitSections(lines) {
  const header = [];
  const sections = {};
  let current = null;

  for (const line of lines) {
    const key = headingKey(line);
    if (key) {
      current = key;
      sections[current] = sections[current] || [];
    } else if (current) {
      sections[current].push(line);
    } else {
      header.push(line);
    }
  }
  return { header, sections };
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/[^\s|,)]+/i;
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,)]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[\w-]+\.(?:dev|io|me|com|net|org|app|ai|co)(?:\/[^\s|,)]*)?/i;

function withScheme(url) {
  return /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^www\./i, '')}`;
}

function digitCount(text) {
  return (text.match(/\d/g) || []).length;
}

function extractContact(headerLines, allLines) {
  const headerText = headerLines.join('\n');
  const emailMatch = headerText.match(EMAIL_RE) || allLines.join('\n').match(EMAIL_RE);

  let phone = '';
  for (const line of headerLines) {
    const candidate = line.match(/\+?\(?\d[\d\s().-]{7,}\d/);
    if (candidate && digitCount(candidate[0]) >= 10) {
      phone = candidate[0].trim();
      break;
    }
  }

  const linkedinMatch = headerText.match(LINKEDIN_RE);
  const githubMatch = headerText.match(GITHUB_RE);
  let website = '';
  const urlMatch = headerText
    .replace(EMAIL_RE, ' ')
    .replace(LINKEDIN_RE, ' ')
    .replace(GITHUB_RE, ' ')
    .match(URL_RE);
  if (urlMatch) website = withScheme(urlMatch[0]);

  const locationMatch = headerLines
    .map((line) => line.replace(EMAIL_RE, ' ').replace(LINKEDIN_RE, ' ').replace(GITHUB_RE, ' ').replace(URL_RE, ' '))
    .join('\n')
    .match(/\b([A-Z][A-Za-z .'-]+),\s*([A-Z]{2})\b/);

  const nameLine = headerLines.find((line) => {
    const words = line.trim().split(/\s+/);
    return (
      words.length >= 2 &&
      words.length <= 4 &&
      /^[A-Za-z][A-Za-z.'-]*$/.test(words[0]) &&
      words.every((word) => /^[A-Za-z][A-Za-z.'-]*$/.test(word)) &&
      !EMAIL_RE.test(line) &&
      !TITLE_KEYWORDS_RE.test(line) &&
      !/resume|curriculum|vitae/i.test(line)
    );
  });
  const fullName = nameLine ? nameLine.trim() : '';
  const nameWords = fullName ? fullName.split(/\s+/) : [];

  return {
    fullName,
    firstName: nameWords[0] || '',
    lastName: nameWords.length > 1 ? nameWords[nameWords.length - 1] : '',
    email: emailMatch ? emailMatch[0] : '',
    phone,
    location: locationMatch ? `${locationMatch[1].trim()}, ${locationMatch[2].trim()}` : '',
    linkedin: linkedinMatch ? withScheme(linkedinMatch[0]) : '',
    github: githubMatch ? withScheme(githubMatch[0]) : '',
    website,
  };
}

function stripBullet(line) {
  return line.replace(BULLET_RE, '').trim();
}

function isBullet(line) {
  return BULLET_RE.test(line);
}

/** Splits "Title at Company", "Title | Company" or "Company, City" into title and company parts. */
function assignTitleAndCompany(parts) {
  const cleaned = parts.map((part) => part.trim()).filter(Boolean);

  if (cleaned.length === 1) {
    const atSplit = cleaned[0].split(/\s+(?:at|@)\s+/i);
    if (atSplit.length === 2) return { title: atSplit[0], company: atSplit[1] };
    const sepSplit = cleaned[0].split(/\s+[|–—-]\s+|\s*\|\s*/);
    if (sepSplit.length === 2) return assignTitleAndCompany(sepSplit);
    const commaSplit = cleaned[0].split(/\s*,\s*/);
    if (commaSplit.length === 2 && TITLE_KEYWORDS_RE.test(commaSplit[0]) !== TITLE_KEYWORDS_RE.test(commaSplit[1])) {
      return assignTitleAndCompany(commaSplit);
    }
    return { title: cleaned[0], company: '' };
  }

  const [first, second] = cleaned;
  const firstIsTitle = TITLE_KEYWORDS_RE.test(first);
  const secondIsTitle = TITLE_KEYWORDS_RE.test(second);
  const companyOf = (text) => text.split(/\s*,\s*|\s+[|–—]\s+/)[0].trim();

  if (secondIsTitle && !firstIsTitle) return { title: second, company: companyOf(first) };
  if (firstIsTitle && !secondIsTitle) return { title: first, company: companyOf(second) };
  return { title: first, company: companyOf(second) };
}

// Form-style labels such as "Current Position*: Programmer Analyst" are not description text.
const LABEL_PREFIX_RE = /^(current|previous|role|position|title|company|duration|dates?|responsibilities|description|location)\b[^:]{0,30}:\s*/i;

function cleanBulletText(text) {
  return String(text || '').replace(LABEL_PREFIX_RE, '').trim();
}

function parseExperience(lines) {
  const entries = [];
  let current = null;

  const addBullet = (text) => {
    const raw = String(text || '').trim();
    const cleaned = cleanBulletText(raw);
    if (!cleaned) return;
    // A short "Label: value" line such as "Current Position*: Programmer Analyst" is metadata, not description.
    if (cleaned !== raw && cleaned.length <= 60) return;
    const headerTexts = [current?.title, current?.company].filter(Boolean).map((t) => t.toLowerCase());
    if (headerTexts.includes(cleaned.toLowerCase())) return;
    current.bullets.push(cleaned);
  };

  lines.forEach((line, index) => {
    if (isBullet(line)) {
      if (current) addBullet(stripBullet(line));
      return;
    }

    const range = line.length <= 110 ? parseDateRange(line) : null;
    if (!range) {
      if (current) addBullet(line);
      return;
    }

    // A short plain line right above a date line is usually the title or company for that entry.
    // It was already added as a bullet of the previous entry, so take it back out.
    const headerParts = [stripDateRange(line)];
    const previous = index > 0 ? lines[index - 1].trim() : '';
    const previousIsHeader =
      previous &&
      !isBullet(previous) &&
      !parseDateRange(previous) &&
      previous.length <= 80 &&
      !/[.;]$/.test(previous);

    if (previousIsHeader) {
      headerParts.unshift(previous);
      if (current && current.bullets[current.bullets.length - 1] === previous) current.bullets.pop();
    }

    const { title, company } = assignTitleAndCompany(headerParts);
    current = {
      title,
      company,
      startDate: range.startText,
      endDate: range.endText,
      current: /^(present|current|now|today)$/i.test(range.endText),
      bullets: [],
      range,
    };
    entries.push(current);
  });

  return entries;
}

function cleanTail(text) {
  return text.replace(/\s*(?:19|20)\d{2}.*$/, '').replace(/[\s|,–—-]+$/, '').trim();
}

function parseEducation(lines) {
  const emptyEntry = () => ({ school: '', degree: '', field: '', graduationYear: '', gpa: '' });
  const entries = [];
  let current = null;

  for (const rawLine of lines) {
    const line = stripBullet(rawLine);
    if (!line) continue;

    const yearMatches = line.match(/(?:19|20)\d{2}/g);
    const gpaMatch = line.match(/gpa[:\s]*([0-4]\.\d{1,2}|\d{1,3}(?:\.\d+)?\s*\/\s*\d{1,3}(?:\.\d+)?)/i);

    if (SCHOOL_RE.test(line)) {
      if (current && current.school) {
        entries.push(current);
        current = null;
      }
      current = current || emptyEntry();
      current.school = cleanTail(line.replace(/gpa[:\s]*\S+/i, ''));
    } else if (DEGREE_RE.test(line)) {
      if (current && current.degree) {
        entries.push(current);
        current = null;
      }
      current = current || emptyEntry();
      const inSplit = line.match(/^(.*?)\s+in\s+(.+)$/i);
      if (inSplit) {
        current.degree = cleanTail(inSplit[1]);
        current.field = cleanTail(inSplit[2]);
      } else {
        current.degree = cleanTail(line);
      }
    }

    if (current && yearMatches) {
      current.graduationYear = yearMatches[yearMatches.length - 1];
    }
    if (current && gpaMatch) {
      current.gpa = gpaMatch[1].replace(/\s+/g, '');
    }
  }
  if (current) entries.push(current);

  return entries.filter((entry) => entry.school || entry.degree);
}

function parseSkills(lines) {
  const skills = [];
  for (const rawLine of lines) {
    let line = stripBullet(rawLine);
    const labelled = line.match(/^([^:]{1,30}):\s*(.+)$/);
    if (labelled) line = labelled[2];
    for (const part of line.split(/[,;|•·]/)) {
      const skill = part.trim().replace(/\.$/, '');
      if (skill.length >= 1 && skill.length <= 50) skills.push(skill);
    }
  }
  return [...new Set(skills)];
}

function bulletsOrLines(lines) {
  return lines.map(stripBullet).filter(Boolean);
}

// PDF and DOCX text extraction can repeat a line back to back. Keep only one copy.
function dedupeAdjacent(items) {
  return items.filter((item, index) => index === 0 || item !== items[index - 1]);
}

/**
 * Parses resume plain text into a structured profile.
 * @param {string} text Resume text with one line per visual line.
 * @param {Date} [now] Injected for tests.
 */
export function parseResumeText(text, now = new Date()) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+$/, '').replace(/^\s+/, ''))
    .filter((line) => line.trim().length > 0);

  const { header, sections } = splitSections(lines);
  const contact = extractContact(header, lines);
  const experience = parseExperience(sections.experience || []);
  const yearsOfExperience = totalYearsFromRanges(
    experience.map((entry) => entry.range).filter(Boolean),
    now,
  );

  const summary = bulletsOrLines(sections.summary || []).join(' ');
  const skillLines = sections.skills || [];
  const skills = parseSkills(skillLines);
  const certifications = bulletsOrLines(sections.certifications || []);
  const projects = bulletsOrLines(sections.projects || []);

  return {
    version: 1,
    contact,
    summary,
    experience: experience.map(({ range, ...entry }) => ({ ...entry, bullets: dedupeAdjacent(entry.bullets.filter(Boolean)) })),
    education: parseEducation(sections.education || []),
    skills,
    certifications,
    projects,
    yearsOfExperience,
    detectedSkills: extractSkills(lines.join('\n')).map((skill) => skill.name),
    parsedAt: now.toISOString(),
  };
}

export function emptyProfile() {
  return {
    version: 1,
    contact: { fullName: '', firstName: '', lastName: '', email: '', phone: '', location: '', linkedin: '', github: '', website: '' },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    projects: [],
    yearsOfExperience: null,
    detectedSkills: [],
    parsedAt: null,
  };
}
