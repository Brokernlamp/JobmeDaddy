import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreMatch, labelFor } from '../src/core/matching.js';
import { parseJobText } from '../src/core/job-text.js';

const profile = (overrides = {}) => ({
  skills: [],
  detectedSkills: [],
  experience: [],
  yearsOfExperience: null,
  ...overrides,
});

test('a profile that meets every requirement scores as a strong match', () => {
  const job = parseJobText([
    'Requirements',
    '- Strong Python skills',
    '- Hands-on PostgreSQL experience',
    '- Experience with AWS',
    '- 5+ years of experience',
  ].join('\n'));
  const result = scoreMatch(
    profile({
      skills: ['Python', 'PostgreSQL', 'AWS'],
      experience: [{ title: 'Senior Backend Engineer', company: 'Acme' }],
      yearsOfExperience: 6,
    }),
    { ...job, title: 'Senior Backend Engineer' },
  );

  assert.equal(result.score, 100);
  assert.equal(result.label, 'Strong match');
  assert.deepEqual(result.breakdown.skills.matched, ['Python', 'PostgreSQL', 'AWS']);
  assert.deepEqual(result.breakdown.skills.missing, []);
});

test('same-category skills earn half credit and absent skills are listed as missing', () => {
  const job = parseJobText('Requirements\n- Experience with Angular\n- Experience with PostgreSQL');
  const result = scoreMatch(profile({ skills: ['React'] }), { ...job, title: '' });

  assert.deepEqual(result.breakdown.skills.transferable, ['Angular']);
  assert.deepEqual(result.breakdown.skills.missing, ['PostgreSQL']);
  assert.equal(result.breakdown.skills.score, 25);
  assert.equal(result.score, 25);
  assert.equal(result.label, 'Weak match');
});

test('unknown years are reported as a note instead of a guessed score', () => {
  const job = parseJobText('Requirements\n- Python');
  const result = scoreMatch(profile({ skills: ['Python'] }), { ...job, title: '' });

  assert.equal(result.breakdown.experience.score, null);
  assert.ok(result.notes.some((note) => /Years of experience/.test(note)));
  assert.equal(result.score, 100);
});

test('a page with no skill list cannot reach a strong match from title and years alone', () => {
  const job = parseJobText('About the role\nWe build great things.\n- 5+ years of experience');
  const result = scoreMatch(
    profile({
      skills: ['Python'],
      experience: [{ title: 'Senior Backend Engineer', company: 'Acme' }],
      yearsOfExperience: 6,
    }),
    { ...job, title: 'Senior Backend Engineer' },
  );

  assert.equal(result.breakdown.skills.score, null);
  assert.ok(result.score < 80, `expected below strong, got ${result.score}`);
  assert.ok(result.notes.some((note) => /No skill requirements/.test(note)));
});

test('labelFor uses the 80/60/40 band edges', () => {
  assert.equal(labelFor(80), 'Strong match');
  assert.equal(labelFor(79), 'Good match');
  assert.equal(labelFor(60), 'Good match');
  assert.equal(labelFor(59), 'Partial match');
  assert.equal(labelFor(40), 'Partial match');
  assert.equal(labelFor(39), 'Weak match');
});

test('an adjacent skill earns 75% credit and is listed as transferable', () => {
  const job = parseJobText('Requirements\n- Experience with MySQL');
  const result = scoreMatch(profile({ skills: ['PostgreSQL'] }), { ...job, title: '' });

  assert.deepEqual(result.breakdown.skills.transferable, ['MySQL']);
  assert.deepEqual(result.breakdown.skills.missing, []);
  assert.equal(result.breakdown.skills.score, 75);
});

test('a junior resume for a senior role loses seniority credit and drags the experience score down', () => {
  const job = parseJobText('Requirements\n- Python');
  const result = scoreMatch(
    profile({ skills: ['Python'], experience: [{ title: 'Junior Developer', company: 'Acme' }] }),
    { ...job, title: 'Senior Backend Engineer' },
  );

  assert.equal(result.breakdown.experience.seniority.jobLevel, 'Senior');
  assert.equal(result.breakdown.experience.seniority.resumeLevel, 'Junior');
  assert.equal(result.breakdown.experience.seniority.score, 30);
  assert.equal(result.breakdown.experience.score, 30);
});

test('site-listed key skills outside the catalog are matched by exact name', () => {
  const job = { ...parseJobText(''), keySkills: ['Software Design', 'Maintenance'] };
  const result = scoreMatch(profile({ skills: ['Software Design', 'Maintenance'] }), { ...job, title: '' });

  assert.deepEqual(result.breakdown.skills.matched, ['Software Design', 'Maintenance']);
  assert.equal(result.breakdown.skills.score, 100);
});

test('seniority uses the most senior resume title, not the most recent one', () => {
  const job = parseJobText('Requirements\n- Python');
  const result = scoreMatch(
    profile({
      skills: ['Python'],
      experience: [{ title: 'Intern', company: 'A' }, { title: 'Engineering Manager', company: 'B' }],
    }),
    { ...job, title: 'Software Engineer' },
  );

  assert.equal(result.breakdown.experience.seniority.resumeLevel, 'Manager or director');
  assert.equal(result.breakdown.experience.seniority.jobLevel, 'Mid-level');
  assert.equal(result.breakdown.experience.seniority.score, 60);
});
