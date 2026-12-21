import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJobText, extractYearsRequired } from '../src/core/job-text.js';

test('splits requirements, nice-to-haves and responsibilities by heading', () => {
  const job = parseJobText([
    'About the role',
    'Build APIs.',
    'Requirements',
    '- 5+ years of experience with Python',
    '- Strong SQL skills',
    'Preferred qualifications',
    '- 10 years of experience with Kubernetes',
    '- Salary: $120,000 - $150,000',
  ].join('\n'));

  assert.deepEqual(job.responsibilities, ['Build APIs.']);
  assert.deepEqual(job.requirements, ['5+ years of experience with Python', 'Strong SQL skills']);
  assert.deepEqual(job.niceToHave, ['10 years of experience with Kubernetes', 'Salary: $120,000 - $150,000']);
  assert.equal(job.yearsRequired, 5, 'years must come from requirements, not preferred');
  assert.equal(job.salary, '$120,000 - $150,000');
});

test('recognises common "Roles and Responsibilities" heading variants', () => {
  const job = parseJobText([
    'Roles and Responsibilities:',
    'Build APIs.',
    'Requirements',
    '- Strong SQL skills',
  ].join('\n'));

  assert.deepEqual(job.responsibilities, ['Build APIs.']);
  assert.deepEqual(job.requirements, ['Strong SQL skills']);
});

test('without headings, lines that read like must-haves become requirements', () => {
  const job = parseJobText('We need strong Python skills.\nMust have 3 years of experience in SQL.\nGreat team culture.');

  assert.deepEqual(job.requirements, ['Must have 3 years of experience in SQL.']);
  assert.equal(job.yearsRequired, 3);
});

test('recognises Skills headings used by Indeed and Glassdoor', () => {
  const job = parseJobText([
    'Skills',
    '- Essential: Python and SQL',
    '- Preferred: React',
  ].join('\n'));

  assert.deepEqual(job.requirements, ['Essential: Python and SQL', 'Preferred: React']);
  assert.deepEqual(job.niceToHave, []);
});

test('extractYearsRequired ignores numbers that are not about experience', () => {
  assert.equal(extractYearsRequired('We were founded 20 years ago.'), null);
  assert.equal(extractYearsRequired('Requires 2-4 years of experience'), 2);
});
