// Splits a job's missing skills into two groups. The extension never invents skills.
// "addable": the resume already describes this skill (in a summary, title, or bullet) but the skills list leaves it out.
// "gaps": the resume does not mention the skill at all, so only add it if it is really true.
import { canonicalSkill, extractSkills } from './skills.js';

function skillKeys(names) {
  return new Set((names || []).map((name) => canonicalSkill(name)?.key).filter(Boolean));
}

/** Skills the resume text mentions that the skills list does not include. */
export function unlistedResumeSkills(profile) {
  const listed = skillKeys([
    ...(Array.isArray(profile.skills) ? profile.skills : []),
    ...(Array.isArray(profile.detectedSkills) ? profile.detectedSkills : []),
  ]);
  const text = [
    profile.summary,
    ...(Array.isArray(profile.experience) ? profile.experience : []).flatMap((entry) => [entry.title, ...(Array.isArray(entry.bullets) ? entry.bullets : [])]),
  ].filter(Boolean).join('\n');
  return extractSkills(text).filter((skill) => !listed.has(skill.key));
}

/** @param {string[]} unlisted Required skills the skills list does not directly cover (missing or transferable). @returns {{addable: string[], gaps: string[]}} */
export function splitSkillGaps(profile, unlisted) {
  const evidenced = skillKeys(unlistedResumeSkills(profile).map((skill) => skill.name));
  const addable = [];
  const gaps = [];
  for (const name of unlisted || []) {
    const key = canonicalSkill(name)?.key;
    if (key && evidenced.has(key)) addable.push(name);
    else gaps.push(name);
  }
  return { addable, gaps };
}

/** Returns a copy of the profile with the given skills appended. Skips any that are already listed (case-insensitive). */
export function addSkills(profile, names) {
  const skills = [...(Array.isArray(profile.skills) ? profile.skills : [])];
  const listed = skillKeys(skills);
  for (const name of names || []) {
    const skill = canonicalSkill(name);
    if (!skill || listed.has(skill.key)) continue;
    skills.push(skill.name);
    listed.add(skill.key);
  }
  return { ...profile, skills };
}
