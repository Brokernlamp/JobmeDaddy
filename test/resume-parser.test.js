import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResumeText } from '../src/core/resume-parser.js';

const NOW = new Date('2025-06-01T00:00:00Z');

const SAMPLE = [
  'Jane Doe',
  'San Francisco, CA | jane.doe@email.com | (415) 555-0199',
  'linkedin.com/in/janedoe | github.com/janedoe',
  '',
  'Summary',
  'Backend engineer with 6 years building scalable APIs and data pipelines.',
  '',
  'Experience',
  'Acme Corp — San Francisco, CA',
  'Senior Software Engineer          Jan 2020 – Present',
  '• Built Node.js and TypeScript microservices on AWS serving 2M users',
  '• Led migration to PostgreSQL, cutting query latency by 40%',
  '',
  'Beta Labs',
  'Software Engineer          Jun 2017 – Dec 2019',
  '- Developed REST APIs in Python and Django',
  '',
  'Education',
  'Stanford University, 2013 – 2017',
  'Bachelor of Science in Computer Science',
  'GPA: 3.8',
  '',
  'Skills',
  'Languages: JavaScript, TypeScript, Python, SQL',
  'Cloud: AWS, Docker, Kubernetes; CI/CD',
  '',
  'Certifications',
  'AWS Certified Solutions Architect – Associate',
].join('\n');

test('parses contact details from the header block', () => {
  const { contact } = parseResumeText(SAMPLE, NOW);
  assert.equal(contact.fullName, 'Jane Doe');
  assert.equal(contact.firstName, 'Jane');
  assert.equal(contact.lastName, 'Doe');
  assert.equal(contact.email, 'jane.doe@email.com');
  assert.equal(contact.phone, '(415) 555-0199');
  assert.equal(contact.location, 'San Francisco, CA');
  assert.equal(contact.linkedin, 'https://linkedin.com/in/janedoe');
  assert.equal(contact.github, 'https://github.com/janedoe');
});

test('parses experience entries with title, company, dates and bullets', () => {
  const { experience } = parseResumeText(SAMPLE, NOW);
  assert.equal(experience.length, 2);

  assert.equal(experience[0].title, 'Senior Software Engineer');
  assert.equal(experience[0].company, 'Acme Corp');
  assert.equal(experience[0].startDate, 'Jan 2020');
  assert.equal(experience[0].endDate, 'Present');
  assert.equal(experience[0].current, true);
  assert.deepEqual(experience[0].bullets, [
    'Built Node.js and TypeScript microservices on AWS serving 2M users',
    'Led migration to PostgreSQL, cutting query latency by 40%',
  ]);

  assert.equal(experience[1].title, 'Software Engineer');
  assert.equal(experience[1].company, 'Beta Labs');
  assert.equal(experience[1].current, false);
  assert.deepEqual(experience[1].bullets, ['Developed REST APIs in Python and Django']);
});

test('keeps one copy when extraction repeats a bullet line back to back', () => {
  const profile = parseResumeText(
    [
      'Experience',
      'Programmer Analyst',
      'Cognizant Technology Solutions',
      'Jan 2024 - Present',
      'Current Position*: Programmer Analyst',
      'Current Position*: Programmer Analyst',
      'Led a team of 4 on AI delivery.',
    ].join('\n'),
    NOW,
  );
  assert.deepEqual(profile.experience[0].bullets, [
    'Current Position*: Programmer Analyst',
    'Led a team of 4 on AI delivery.',
  ]);
});

test('splits a one-line "Title, Company Date" header', () => {
  const profile = parseResumeText(
    ['Experience', 'Software Engineer, Acme Inc. Jan 2020 – Present', '- Shipped things'].join('\n'),
    NOW,
  );
  assert.equal(profile.experience[0].title, 'Software Engineer');
  assert.equal(profile.experience[0].company, 'Acme Inc.');
});

test('parses education and keeps the latest graduation year', () => {
  const { education } = parseResumeText(SAMPLE, NOW);
  assert.deepEqual(education, [
    {
      school: 'Stanford University',
      degree: 'Bachelor of Science',
      field: 'Computer Science',
      graduationYear: '2017',
      gpa: '3.8',
    },
  ]);
});

test('splits labelled skill lines and keeps CI/CD intact', () => {
  const { skills } = parseResumeText(SAMPLE, NOW);
  assert.deepEqual(skills, ['JavaScript', 'TypeScript', 'Python', 'SQL', 'AWS', 'Docker', 'Kubernetes', 'CI/CD']);
});

test('computes years of experience without double-counting overlapping roles', () => {
  const profile = parseResumeText(
    [
      'Experience',
      'Company A',
      'Engineer 03/2019 to 06/2021',
      'Company B',
      'Engineer 2020 - 2022',
    ].join('\n'),
    NOW,
  );
  // 03/2019 to 06/2021 plus 2020 to 2022 overlaps; merged span is Mar 2019 to Dec 2022 = 3.8 years.
  assert.equal(profile.yearsOfExperience, 3.8);
});

test('does not treat a bullet with a date range as a new job', () => {
  const profile = parseResumeText(
    ['Experience', 'Acme', 'Engineer Jan 2020 – Present', '• Grew traffic 2019 - 2021 by 3x'].join('\n'),
    NOW,
  );
  assert.equal(profile.experience.length, 1);
  assert.deepEqual(profile.experience[0].bullets, ['Grew traffic 2019 - 2021 by 3x']);
});

test('returns empty collections for text with no recognisable sections', () => {
  const profile = parseResumeText('just some random words', NOW);
  assert.deepEqual(profile.experience, []);
  assert.deepEqual(profile.education, []);
  assert.equal(profile.yearsOfExperience, null);
});
