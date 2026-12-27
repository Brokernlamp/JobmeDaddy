// Builds a structured, reasoning-ready knowledge base from a parsed resume profile.
// Each answer comes with the evidence it was derived from, so callers can show or verify it.
// Pure logic: no DOM or chrome access, so it runs under Node tests.
import { parseDateRange, totalYearsFromRanges } from './dates.js';
import { canonicalSkill, extractSkills } from './skills.js';

const DEGREE_LEVELS = [
  { level: 4, re: /\b(ph\.?\s?d|doctorate|doctoral)\b/i },
  { level: 3, re: /\b(master|mba|m\.?\s?s\.?c?|m\.?\s?a|m\.?\s?tech|m\.?\s?eng)\b/i },
  { level: 2, re: /\b(bachelor|b\.?\s?s\.?c?|b\.?\s?a|b\.?\s?e|b\.?\s?tech|b\.?\s?eng)\b/i },
  { level: 1, re: /\b(associate|diploma)\b/i },
];

/** 0 = unknown, 1 = diploma/associate, 2 = bachelor, 3 = master, 4 = doctorate. */
export function degreeLevel(degree) {
  const text = String(degree || '');
  const match = DEGREE_LEVELS.find((entry) => entry.re.test(text));
  return match ? match.level : 0;
}

function rangeOf(entry) {
  if (!entry?.startDate) return null;
  return parseDateRange(`${entry.startDate} - ${entry.endDate || 'present'}`);
}

function roleSkills(entry) {
  const text = [entry.title, ...(entry.bullets || [])].filter(Boolean).join('\n');
  return extractSkills(text);
}

/**
 * @param {object} profile Output of parseResumeText.
 * @param {{now?: Date}} [options]
 * @returns {object} knowledge base with roles, skills, education, totalYears and issues.
 */
export function buildKnowledgeBase(profile, { now = new Date() } = {}) {
  const roles = [];
  const skills = new Map();
  const issues = [];

  const ensureSkill = (key, name) => {
    if (!skills.has(key)) {
      skills.set(key, { key, name, roleIds: [], listedInSkillsSection: false, mentionedInProjects: false });
    }
    return skills.get(key);
  };

  (profile?.experience || []).forEach((entry, index) => {
    const range = rangeOf(entry);
    const id = `role-${index}`;
    if (!range) {
      issues.push({ type: 'role-without-dates', roleId: id, message: `"${entry.title || 'Untitled role'}" has no readable dates.` });
    }
    const role = {
      id,
      title: entry.title || '',
      company: entry.company || '',
      startDate: entry.startDate || '',
      endDate: entry.current ? 'Present' : entry.endDate || '',
      current: Boolean(entry.current),
      range,
      skills: [],
      bullets: entry.bullets || [],
    };
    for (const skill of roleSkills(entry)) {
      ensureSkill(skill.key, skill.name).roleIds.push(id);
      role.skills.push(skill.key);
    }
    roles.push(role);
  });

  for (const raw of profile?.skills || []) {
    const canonical = canonicalSkill(raw);
    if (canonical) ensureSkill(canonical.key, canonical.name).listedInSkillsSection = true;
  }
  for (const project of profile?.projects || []) {
    for (const found of extractSkills(project)) ensureSkill(found.key, found.name).mentionedInProjects = true;
  }

  for (const skill of skills.values()) {
    if (skill.listedInSkillsSection && !skill.roleIds.length) {
      issues.push({ type: 'skill-not-evidenced', skill: skill.key, message: `"${skill.name}" is listed but not used in any dated role.` });
    }
  }

  const education = (profile?.education || []).map((entry) => ({
    school: entry.school || '',
    degree: entry.degree || '',
    field: entry.field || '',
    level: degreeLevel(entry.degree),
    year: entry.graduationYear ? Number(entry.graduationYear) : null,
  }));

  const ranges = roles.map((role) => role.range).filter(Boolean);
  return {
    now,
    roles,
    skills,
    education,
    certifications: profile?.certifications || [],
    projects: profile?.projects || [],
    totalYears: totalYearsFromRanges(ranges, now),
    issues,
  };
}

/**
 * How long a skill was used, computed from the union of date ranges of roles that mention it.
 * Overlapping roles count once. Skills only in the skills list or projects get years = null.
 * @returns {{skill: string, years: number|null, roles: string[], listedOnly: boolean, reasoning: string}}
 */
export function skillExperience(kb, rawSkill) {
  const key = canonicalSkill(rawSkill)?.key;
  const skill = key && kb.skills.get(key);
  if (!skill) {
    return { skill: String(rawSkill || ''), years: 0, roles: [], listedOnly: false, reasoning: `No evidence of "${rawSkill}" in the resume.` };
  }
  const roles = kb.roles.filter((role) => skill.roleIds.includes(role.id));
  const ranges = roles.map((role) => role.range).filter(Boolean);
  const years = ranges.length ? totalYearsFromRanges(ranges, kb.now) : null;
  const titles = roles.map((role) => `${role.title} at ${role.company}`.trim());
  const reasoning = roles.length
    ? `"${skill.name}" appears in ${roles.length} dated role(s): ${titles.join('; ')}. Overlapping time is counted once.`
    : `"${skill.name}" is listed or mentioned in projects, but not in any dated role.`;
  return { skill: skill.name, years, roles: titles, listedOnly: roles.length === 0, reasoning };
}

/** The current role, or the most recent one by end date when none is marked current. */
export function currentRole(kb) {
  const current = kb.roles.find((role) => role.current);
  if (current) return { role: current, reasoning: 'Marked as current (ends at Present).' };
  const dated = kb.roles.filter((role) => role.range);
  if (!dated.length) return { role: null, reasoning: 'No roles with readable dates.' };
  const latest = dated.reduce((a, b) => (monthIndex(b.range.end) > monthIndex(a.range.end) ? b : a));
  return { role: latest, reasoning: `No role is marked current; latest end date is ${latest.endDate}.` };
}

function monthIndex(point) {
  return point.year * 12 + point.month;
}

/** Highest degree by level. Ties go to the most recent graduation year. */
export function highestEducation(kb) {
  if (!kb.education.length) return { education: null, reasoning: 'No education entries.' };
  const ranked = [...kb.education].sort((a, b) => b.level - a.level || (b.year || 0) - (a.year || 0));
  const top = ranked[0];
  return { education: top, reasoning: top.level ? `Highest level found: ${top.degree}.` : 'Degree level could not be determined.' };
}
