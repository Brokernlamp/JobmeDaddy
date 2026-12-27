// Scores how well a parsed resume profile fits a parsed job posting (0-100) with a breakdown.
import { extractSkills, canonicalSkill } from './skills.js';

const WEIGHTS = { skills: 0.6, experience: 0.25, title: 0.15 };
const TRANSFERABLE_CREDIT = 0.5;
const ADJACENT_CREDIT = 0.75;
const NICE_TO_HAVE_WEIGHT = 0.5;
const UNKNOWN_SKILLS_CREDIT = 0.5;
const TITLE_STOPWORDS = new Set([
  'and', 'the', 'for', 'with', 'remote', 'hybrid', 'onsite', 'job', 'role', 'position', 'contract',
  'full', 'time', 'part', 'united', 'states', 'usa',
]);

// Pairs where experience in one reasonably covers the other. Names must match SKILL_CATALOG.
const ADJACENT_PAIRS = [
  ['PostgreSQL', 'MySQL'], ['PostgreSQL', 'SQL Server'], ['MySQL', 'SQL Server'],
  ['MongoDB', 'DynamoDB'],
  ['AWS', 'GCP'], ['AWS', 'Azure'], ['GCP', 'Azure'],
  ['Docker', 'Kubernetes'],
  ['Jenkins', 'GitHub Actions'],
  ['Django', 'Flask'], ['Flask', 'FastAPI'], ['Django', 'FastAPI'],
  ['React', 'Vue'], ['Angular', 'Vue'],
  ['JavaScript', 'TypeScript'],
  ['Java', 'Kotlin'], ['Java', 'Scala'],
  ['TensorFlow', 'PyTorch'], ['Machine Learning', 'Deep Learning'],
  ['Tableau', 'Power BI'],
  ['Prometheus', 'Grafana'],
  ['Selenium', 'Cypress'], ['Selenium', 'Playwright'], ['Cypress', 'Playwright'],
  ['iOS', 'Android'], ['React Native', 'Flutter'],
];

const ADJACENT = new Map();
for (const [a, b] of ADJACENT_PAIRS) {
  const first = a.toLowerCase();
  const second = b.toLowerCase();
  if (!ADJACENT.has(first)) ADJACENT.set(first, new Set());
  if (!ADJACENT.has(second)) ADJACENT.set(second, new Set());
  ADJACENT.get(first).add(second);
  ADJACENT.get(second).add(first);
}

// Index into LEVEL_NAMES. Unqualified titles such as "Software Engineer" count as mid-level.
const LEVEL_NAMES = ['Intern', 'Junior', 'Mid-level', 'Senior', 'Lead or principal', 'Manager or director'];
const MID_LEVEL = 2;
const SENIORITY_PATTERNS = [
  { level: 0, pattern: /\b(intern|internship|trainee|co-?op)\b/ },
  { level: 1, pattern: /\b(junior|jr|associate|entry[- ]level)\b/ },
  { level: 3, pattern: /\b(senior|sr)\b/ },
  { level: 4, pattern: /\b(lead|staff|principal|architect)\b/ },
  { level: 5, pattern: /\b(manager|director|head of|vp|vice president|chief)\b/ },
];

function seniorityLevel(title) {
  const text = String(title || '').toLowerCase();
  if (!text.trim()) return null;
  let found = null;
  for (const { level, pattern } of SENIORITY_PATTERNS) {
    if (pattern.test(text) && (found === null || level > found)) found = level;
  }
  return found ?? MID_LEVEL;
}

function resumeSeniority(profile) {
  const levels = (Array.isArray(profile.experience) ? profile.experience : [])
    .map((entry) => seniorityLevel(entry.title))
    .filter((level) => level !== null);
  return levels.length === 0 ? null : Math.max(...levels);
}

// Under-levelled candidates lose more credit than over-levelled ones.
function seniorityFit(jobLevel, resumeLevel) {
  const gap = resumeLevel - jobLevel;
  if (gap === 0) return 1;
  if (gap > 0) return gap === 1 ? 0.85 : 0.6;
  const under = -gap;
  if (under === 1) return 0.6;
  if (under === 2) return 0.3;
  return 0.1;
}

function profileSkillIndex(profile) {
  const index = new Map();
  const add = (skill) => {
    if (!skill || !skill.key) return;
    index.set(skill.key, skill);
  };
  for (const raw of Array.isArray(profile.skills) ? profile.skills : []) add(canonicalSkill(raw));
  for (const raw of profile.detectedSkills || []) add(canonicalSkill(raw));
  return index;
}

function titleTokens(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length >= 3 && !TITLE_STOPWORDS.has(word));
}

function hasAdjacentSkill(key, profileIndex) {
  const neighbours = ADJACENT.get(key);
  if (!neighbours) return false;
  for (const neighbour of neighbours) {
    if (profileIndex.has(neighbour)) return true;
  }
  return false;
}

function scoreSkills(profile, job) {
  const profileIndex = profileSkillIndex(profile);
  const profileCategories = new Set();
  for (const skill of profileIndex.values()) {
    if (skill.category) profileCategories.add(skill.category);
  }

  // Combine requirements, description, and site-listed keySkills (deduplicated by canonical key).
  const required = [];
  const requiredKeys = new Set();
  const addRequired = (skill) => {
    if (!skill || !skill.key || requiredKeys.has(skill.key)) return;
    requiredKeys.add(skill.key);
    required.push(skill);
  };

  for (const skill of extractSkills(job.requirements.join('\n'))) addRequired(skill);
  for (const skill of extractSkills(job.description || '')) addRequired(skill);
  // Site-listed skills keep their exact wording, so ones outside the catalog (e.g. "Software Design") can still match.
  for (const raw of job.keySkills || []) addRequired(canonicalSkill(raw));

  const nice = extractSkills(job.niceToHave.join('\n')).filter((skill) => !requiredKeys.has(skill.key));

  const matched = [];
  const missing = [];
  const transferable = [];
  let credit = 0;
  let weight = 0;

  for (const skill of required) {
    weight += 1;
    if (profileIndex.has(skill.key)) {
      matched.push(skill.name);
      credit += 1;
    } else if (hasAdjacentSkill(skill.key, profileIndex)) {
      transferable.push(skill.name);
      credit += ADJACENT_CREDIT;
    } else if (skill.category && profileCategories.has(skill.category)) {
      transferable.push(skill.name);
      credit += TRANSFERABLE_CREDIT;
    } else {
      missing.push(skill.name);
    }
  }

  const niceMatched = [];
  for (const skill of nice) {
    weight += NICE_TO_HAVE_WEIGHT;
    if (profileIndex.has(skill.key)) {
      niceMatched.push(skill.name);
      credit += NICE_TO_HAVE_WEIGHT;
    }
  }

  if (weight === 0) return { score: null, matched, missing, transferable, niceMatched };
  return {
    score: credit / weight,
    matched,
    missing,
    transferable,
    niceMatched,
  };
}

function scoreExperience(profile, job) {
  const required = job.yearsRequired;
  const have = profile.yearsOfExperience;
  let yearsScore = null;
  if (required != null && have != null) {
    yearsScore = required <= 0 ? 1 : Math.min(1, have / required);
  }

  const jobLevel = seniorityLevel(job.title);
  const resumeLevel = resumeSeniority(profile);
  const seniorityScore = jobLevel === null || resumeLevel === null ? null : seniorityFit(jobLevel, resumeLevel);

  const parts = [yearsScore, seniorityScore].filter((part) => part !== null);
  const score = parts.length === 0 ? null : parts.reduce((sum, part) => sum + part, 0) / parts.length;
  return {
    score,
    required,
    have,
    seniority: {
      score: seniorityScore,
      jobLevel: jobLevel === null ? null : LEVEL_NAMES[jobLevel],
      resumeLevel: resumeLevel === null ? null : LEVEL_NAMES[resumeLevel],
    },
  };
}

function scoreTitle(profile, job) {
  const jobTokens = [...new Set(titleTokens(job.title))];
  if (jobTokens.length === 0) return { score: null, overlap: [] };
  const resumeTokens = new Set(titleTokens(
    (Array.isArray(profile.experience) ? profile.experience : []).map((entry) => entry.title).join(' '),
  ));
  const overlap = jobTokens.filter((token) => resumeTokens.has(token));
  return { score: overlap.length / jobTokens.length, overlap };
}

export function labelFor(score) {
  if (score >= 80) return 'Strong match';
  if (score >= 60) return 'Good match';
  if (score >= 40) return 'Partial match';
  return 'Weak match';
}

/**
 * @param {object} profile Structured resume profile from parseResumeText.
 * @param {object} job Parsed job from parseJobText plus title and company.
 * @returns {{score: number, label: string, breakdown: object, notes: string[]}}
 */
export function scoreMatch(profile, job) {
  const skills = scoreSkills(profile, job);
  const experience = scoreExperience(profile, job);
  const title = scoreTitle(profile, job);

  // With no skill list, skills get neutral credit instead of being dropped, so years and title alone can't reach a strong score.
  const parts = [
    { key: 'skills', score: skills.score ?? UNKNOWN_SKILLS_CREDIT },
    { key: 'experience', score: experience.score },
    { key: 'title', score: title.score },
  ].filter((part) => part.score !== null);

  const notes = [];
  if (skills.score === null) notes.push('No skill requirements were found on this page.');
  if (experience.score === null) notes.push('Years of experience or seniority could not be compared (missing dates, titles, or requirement).');
  if (title.score === null) notes.push('Job title was not available.');

  const totalWeight = parts.reduce((sum, part) => sum + WEIGHTS[part.key], 0);
  const raw = totalWeight === 0 ? 0 : parts.reduce((sum, part) => sum + WEIGHTS[part.key] * part.score, 0) / totalWeight;
  const score = Math.round(raw * 100);

  return {
    score,
    label: labelFor(score),
    breakdown: {
      skills: {
        score: skills.score === null ? null : Math.round(skills.score * 100),
        matched: skills.matched,
        missing: skills.missing,
        transferable: skills.transferable,
        niceMatched: skills.niceMatched,
      },
      experience: {
        score: experience.score === null ? null : Math.round(experience.score * 100),
        requiredYears: experience.required,
        resumeYears: experience.have,
        seniority: {
          score: experience.seniority.score === null ? null : Math.round(experience.seniority.score * 100),
          jobLevel: experience.seniority.jobLevel,
          resumeLevel: experience.seniority.resumeLevel,
        },
      },
      title: {
        score: title.score === null ? null : Math.round(title.score * 100),
        overlap: title.overlap,
      },
    },
    notes,
  };
}
