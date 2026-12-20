import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplicationPage } from '../src/adapters/application-form.js';
import { glassdoor } from '../src/adapters/sites.js';

const base = { url: 'https://example.com/blog/post', title: 'Our blog', fieldCount: 5, hasPassword: false, hasResumeField: false, hasJobPostingJsonLd: false };

test('isApplicationPage accepts a job URL with enough fields', () => {
  assert.equal(isApplicationPage({ ...base, url: 'https://jobs.acme.com/openings/123/apply' }), true);
});

test('isApplicationPage accepts a resume upload or JobPosting JSON-LD without a job URL', () => {
  assert.equal(isApplicationPage({ ...base, hasResumeField: true }), true);
  assert.equal(isApplicationPage({ ...base, hasJobPostingJsonLd: true }), true);
});

test('isApplicationPage ignores a generic form on a non-job page', () => {
  assert.equal(isApplicationPage({ ...base, title: 'Subscribe to our newsletter' }), false);
});

test('isApplicationPage rejects login pages and pages with too few fields', () => {
  assert.equal(isApplicationPage({ ...base, url: 'https://jobs.acme.com/apply', hasPassword: true }), false);
  assert.equal(isApplicationPage({ ...base, url: 'https://jobs.acme.com/apply', fieldCount: 2 }), false);
});

test('glassdoor adapter matches a single posting only', () => {
  const posting = new URL('https://www.glassdoor.co.in/job-listing/senior-engineer-acme-JV_IC123.htm?jl=456');
  const results = new URL('https://www.glassdoor.co.in/Job/bangalore-software-jobs-SRCH_IL.htm');
  assert.equal(glassdoor.matches(posting), true);
  assert.equal(glassdoor.matches(results), false);
});
