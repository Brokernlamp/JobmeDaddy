import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResumeText } from '../src/core/resume-parser.js';
import { buildKnowledgeBase, skillExperience, currentRole, highestEducation } from '../src/core/knowledge.js';

const NOW = new Date('2025-06-01T00:00:00Z');

const RESUME = [
  'Jane Doe',
  'jane.doe@email.com',
  '',
  'Experience',
  'Acme Corp',
  'Senior Software Engineer          Jan 2020 – Present',
  '• Built Node.js and TypeScript microservices on AWS',
  '• Led migration to PostgreSQL',
  '',
  'Beta Labs',
  'Software Engineer          Jun 2017 – Dec 2019',
  '- Developed REST APIs in Python and Django',
  '- Wrote Python data pipelines',
  '',
  'Education',
  'Stanford University, 2013 – 2017',
  'Bachelor of Science in Computer Science',
  'Stanford University, 2017 – 2019',
  'Master of Science in Data Science',
  '',
  'Skills',
  'Python, Kubernetes',
].join('\n');

test('skill years count only the dated roles that mention it', () => {
  const kb = buildKnowledgeBase(parseResumeText(RESUME, NOW), { now: NOW });
  const python = skillExperience(kb, 'Python');
  assert.equal(python.years, 2.6);
  assert.equal(python.roles.length, 1);
  assert.match(python.reasoning, /Beta Labs/);
});

test('overlapping roles are counted once for a skill', () => {
  const text = [
    'Jane Doe',
    'Experience',
    'Acme',
    'Engineer Jan 2020 – Dec 2020',
    '- Built Node.js services',
    'Beta',
    'Engineer Jan 2020 – Dec 2020',
    '- Built Node.js tools',
  ].join('\n');
  const kb = buildKnowledgeBase(parseResumeText(text, NOW), { now: NOW });
  assert.equal(skillExperience(kb, 'Node.js').years, 1);
});

test('a skill only in the skills list has no years and is flagged', () => {
  const kb = buildKnowledgeBase(parseResumeText(RESUME, NOW), { now: NOW });
  const k8s = skillExperience(kb, 'Kubernetes');
  assert.equal(k8s.years, null);
  assert.equal(k8s.listedOnly, true);
  assert.ok(kb.issues.some((issue) => issue.type === 'skill-not-evidenced' && issue.skill === 'kubernetes'));
});

test('an unknown skill returns zero years, not a guess', () => {
  const kb = buildKnowledgeBase(parseResumeText(RESUME, NOW), { now: NOW });
  assert.equal(skillExperience(kb, 'COBOL').years, 0);
});

test('current role is the one ending at Present', () => {
  const kb = buildKnowledgeBase(parseResumeText(RESUME, NOW), { now: NOW });
  assert.equal(currentRole(kb).role.company, 'Acme Corp');
});

test('highest education is the master degree, not the newer bachelor', () => {
  const kb = buildKnowledgeBase(parseResumeText(RESUME, NOW), { now: NOW });
  assert.equal(highestEducation(kb).education.level, 3);
});
