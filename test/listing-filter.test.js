import test from 'node:test';
import assert from 'node:assert/strict';
import { hiddenListingKeys, isFilterActive, normalizeUrl } from '../src/core/listing-filter.js';

const CARDS = [
  {
    key: '1',
    url: 'https://www.naukri.com/job-listings-1',
    title: 'Backend Engineer',
    company: 'Acme',
    location: 'Remote',
    salary: '20-30 LPA',
    score: 85,
    missing: [],
    tags: ['node', 'postgres'],
  },
  {
    key: '2',
    url: 'https://www.naukri.com/job-listings-2',
    title: 'PHP Intern',
    company: 'Beta',
    location: 'Bengaluru',
    salary: 'Not disclosed',
    score: 52,
    missing: ['php', 'laravel', 'mysql'],
    tags: ['php'],
  },
  {
    key: '3',
    url: 'https://www.naukri.com/job-listings-3',
    title: 'Platform Engineer',
    company: 'Gamma',
    location: 'Hybrid - Pune',
    salary: '18 LPA',
    score: 68,
    missing: ['k8s'],
    tags: ['go', 'docker'],
  },
];

test('min score hides only scored cards below the threshold', () => {
  const hidden = hiddenListingKeys([...CARDS, { key: '4', url: '', score: null }], { minScore: 60 });
  assert.deepEqual([...hidden], ['2']);
});

test('no filter hides nothing', () => {
  assert.equal(hiddenListingKeys(CARDS, {}).size, 0);
});

test('hide applied matches URLs ignoring query string, hash, case, and trailing slash', () => {
  const hidden = hiddenListingKeys(CARDS, {
    hideApplied: true,
    appliedUrls: ['HTTPS://www.naukri.com/job-listings-1/?src=search#top'],
  });
  assert.deepEqual([...hidden], ['1']);
});

test('hide applied leaves cards alone when the option is off', () => {
  const hidden = hiddenListingKeys(CARDS, {
    hideApplied: false,
    appliedUrls: ['https://www.naukri.com/job-listings-1'],
  });
  assert.equal(hidden.size, 0);
});

test('ultra filters: workMode, salaryOnly, maxMissingSkills, include/exclude keywords', () => {
  assert.deepEqual([...hiddenListingKeys(CARDS, { workMode: 'remote' })], ['2', '3']);
  assert.deepEqual([...hiddenListingKeys(CARDS, { workMode: 'hybrid' })], ['1', '2']);
  assert.deepEqual([...hiddenListingKeys(CARDS, { salaryOnly: true })], ['2']);
  assert.deepEqual([...hiddenListingKeys(CARDS, { maxMissingSkills: 1 })], ['2']);
  assert.deepEqual([...hiddenListingKeys(CARDS, { includeKeywords: 'node, go' })], ['2']);
  assert.deepEqual([...hiddenListingKeys(CARDS, { excludeKeywords: 'intern, php' })], ['2']);
});

test('isFilterActive is true when any filter option is on', () => {
  assert.equal(isFilterActive({ minScore: 0, hideApplied: false, workMode: 'all' }), false);
  assert.equal(isFilterActive({ workMode: 'remote' }), true);
  assert.equal(isFilterActive({ salaryOnly: true }), true);
  assert.equal(isFilterActive({ maxMissingSkills: 0 }), true);
  assert.equal(isFilterActive({ includeKeywords: 'react' }), true);
});

test('normalizeUrl returns an empty string for missing or invalid URLs', () => {
  assert.equal(normalizeUrl(''), '');
  assert.equal(normalizeUrl('not a url'), '');
});
