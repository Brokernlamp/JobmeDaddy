import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applicationsToCsv,
  computeSelectionStats,
  filterApplications,
  type DashboardApplication,
} from './applications.ts';

const SAMPLE: DashboardApplication[] = [
  {
    id: '1',
    job_title: 'Backend Engineer',
    company: 'Acme, Inc.',
    source_portal: 'greenhouse',
    job_url: 'https://boards.greenhouse.io/acme/1',
    match_score: 85,
    score_label: 'Strong match',
    status: 'interview',
    applied_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-05T10:00:00.000Z',
  },
  {
    id: '2',
    job_title: 'Platform Engineer',
    company: 'Beta',
    source_portal: 'lever',
    job_url: 'https://jobs.lever.co/beta/2',
    match_score: 65,
    score_label: 'Good match',
    status: 'rejected',
    applied_at: '2026-12-02T10:00:00.000Z',
    updated_at: '2026-12-06T10:00:00.000Z',
  },
  {
    id: '3',
    job_title: 'Staff Engineer',
    company: 'Gamma',
    source_portal: 'indeed',
    job_url: 'https://indeed.com/viewjob?jk=3',
    match_score: 50,
    score_label: 'Partial match',
    status: 'applied',
    applied_at: '2026-12-10T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z',
  },
];

test('computeSelectionStats excludes pending applications from decided rate', () => {
  const stats = computeSelectionStats(SAMPLE);
  assert.equal(stats.total, 3);
  assert.equal(stats.pending, 1);
  assert.equal(stats.decided, 2);
  assert.equal(stats.selected, 1);
  assert.equal(stats.rate, 50);
  assert.equal(stats.bands.find((b) => b.label === 'Strong match')?.rate, 100);
  assert.equal(stats.bands.find((b) => b.label === 'Good match')?.rate, 0);
});

test('filterApplications filters by status, minScore, and search query', () => {
  assert.equal(filterApplications(SAMPLE, { status: 'interview' }).length, 1);
  assert.equal(filterApplications(SAMPLE, { minScore: 60 }).length, 2);
  assert.equal(filterApplications(SAMPLE, { search: 'acme' }).length, 1);
});

test('applicationsToCsv escapes commas and quotes and prevents formula injection', () => {
  const csv = applicationsToCsv([
    ...SAMPLE,
    {
      ...SAMPLE[0],
      id: '4',
      job_title: '=HYPERLINK("http://evil")',
      company: 'Quote "Co"',
    },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 5);
  assert.match(lines[1], /"Acme, Inc\."/);
  assert.match(lines[4], /^"'=HYPERLINK/);
  assert.match(lines[4], /"Quote ""Co"""/);
});
