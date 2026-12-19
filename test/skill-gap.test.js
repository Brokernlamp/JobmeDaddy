import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSkills, splitSkillGaps, unlistedResumeSkills } from '../src/core/skill-gap.js';

const profile = {
  skills: ['Python'],
  detectedSkills: [],
  summary: 'Built APIs and shipped everything with Docker.',
  experience: [{ title: 'Backend Engineer', bullets: ['Ran services on Kubernetes'] }],
};

test('splitSkillGaps puts skills the resume describes in addable and the rest in gaps', () => {
  const gap = splitSkillGaps(profile, ['Docker', 'Kubernetes', 'Rust']);
  assert.deepEqual(gap.addable, ['Docker', 'Kubernetes']);
  assert.deepEqual(gap.gaps, ['Rust']);
});

test('unlistedResumeSkills ignores skills already in the skills list', () => {
  const listed = { ...profile, skills: ['Python', 'Docker'] };
  const names = unlistedResumeSkills(listed).map((skill) => skill.name);
  assert.ok(!names.includes('Docker'));
  assert.ok(names.includes('Kubernetes'));
});

test('addSkills appends new skills without duplicating case-insensitive matches and leaves the input unchanged', () => {
  const original = { ...profile, skills: ['docker'] };
  const updated = addSkills(original, ['Docker', 'Kubernetes']);
  assert.equal(updated.skills.length, 2);
  assert.equal(updated.skills[0], 'docker');
  assert.deepEqual(original.skills, ['docker']);
});

test('addSkills with nothing to add returns the same skills', () => {
  assert.deepEqual(addSkills(profile, []).skills, profile.skills);
});
