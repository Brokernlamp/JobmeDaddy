import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlToText, jobFromJsonLd } from '../src/adapters/generic.js';

test('a "Not disclosed" salary placeholder is not reported as a salary', () => {
  const job = jobFromJsonLd([
    JSON.stringify({
      '@type': 'JobPosting',
      title: 'Analyst',
      description: 'Analyse data.',
      baseSalary: { '@type': 'MonetaryAmount', currency: 'INR', value: { '@type': 'QuantitativeValue', value: 'Not disclosed', unitText: 'P.A.' } },
    }),
  ]);
  assert.equal(job.salary, '');
});

test('finds a JobPosting nested inside @graph and skips invalid JSON blocks', () => {
  const job = jobFromJsonLd([
    '{ not valid json',
    JSON.stringify({
      '@graph': [
        { '@type': 'WebSite', name: 'Careers' },
        {
          '@type': 'JobPosting',
          title: 'Data Analyst',
          hiringOrganization: { name: 'Acme' },
          description: '<p>Build dashboards.</p><ul><li>3+ years of SQL</li></ul>',
        },
      ],
    }),
  ]);
  assert.equal(job.title, 'Data Analyst');
  assert.equal(job.company, 'Acme');
  assert.equal(job.description, 'Build dashboards.\n- 3+ years of SQL');
});

test('reads skill and qualification fields from JobPosting JSON-LD', () => {
  const job = jobFromJsonLd([
    JSON.stringify({
      '@type': 'JobPosting',
      title: 'Backend Engineer',
      description: '<p>Build reliable APIs.</p>',
      skills: ['Python', 'PostgreSQL', 'REST APIs'],
      qualifications: 'Experience with AWS and Docker',
    }),
  ]);
  assert.deepEqual(job.keySkills.sort(), ['AWS', 'Docker', 'PostgreSQL', 'Python', 'REST APIs']);
});

test('returns null when no JobPosting has a description', () => {
  assert.equal(jobFromJsonLd(['{"@type":"JobPosting","title":"x"}']), null);
});

test('htmlToText decodes common entities and keeps one block per line', () => {
  assert.equal(htmlToText('<div>R&amp;D&nbsp;team</div><br>Remote'), 'R&D team\nRemote');
});

test('formats a QuantitativeValue salary range with currency and unit', () => {
  const job = jobFromJsonLd([
    JSON.stringify({
      '@type': 'JobPosting',
      title: 'Analyst',
      description: '<p>Build dashboards.</p>',
      baseSalary: {
        '@type': 'MonetaryAmount',
        currency: 'USD',
        value: { '@type': 'QuantitativeValue', minValue: 120000, maxValue: 150000, unitText: 'YEAR' },
      },
    }),
  ]);
  assert.equal(job.salary, '$120,000 - $150,000 per year');
});

test('formats a single plain salary value and leaves salary empty when absent', () => {
  const withSingle = jobFromJsonLd([
    JSON.stringify({ '@type': 'JobPosting', description: 'x', baseSalary: { currency: 'USD', value: 90000 } }),
  ]);
  assert.equal(withSingle.salary, '$90,000');

  const withoutSalary = jobFromJsonLd([JSON.stringify({ '@type': 'JobPosting', description: 'x' })]);
  assert.equal(withoutSalary.salary, '');
});
