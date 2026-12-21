import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplicationPage } from '../src/adapters/application-form.js';
import { glassdoor, indeed } from '../src/adapters/sites.js';
import { scrapeJob } from '../src/adapters/index.js';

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
  const partner = new URL('https://www.glassdoor.com/Partner/jobListing.htm?guid=123');
  assert.equal(glassdoor.matches(posting), true);
  assert.equal(glassdoor.matches(partner), true);
  assert.equal(glassdoor.matches(results), false);
});

test('indeed adapter supports detail URLs across country domains', () => {
  assert.equal(indeed.matches(new URL('https://www.indeed.com/viewjob?jk=123')), true);
  assert.equal(indeed.matches(new URL('https://in.indeed.com/jobs/view/backend-engineer-123')), true);
  assert.equal(indeed.matches(new URL('https://www.indeed.co.uk/job/backend-engineer-123')), true);
  assert.equal(indeed.matches(new URL('https://www.indeed.com/jobs?q=software+engineer')), false);
});

test('Indeed detail fixtures return title, company and catalog skills', () => {
  const heading = { innerText: 'Full job description', textContent: 'Full job description', nextElementSibling: null };
  const description = {
    innerText: 'Skills\n- Python\n- SQL\n- React',
    textContent: 'Skills\n- Python\n- SQL\n- React',
  };
  heading.nextElementSibling = description;
  const region = {
    querySelector: (selector) => {
      if (selector.includes('h5')) return { innerText: 'Junior Software Developer', textContent: 'Junior Software Developer' };
      if (selector.includes('/cmp/')) return { innerText: 'MobileIT LLC', textContent: 'MobileIT LLC' };
      return null;
    },
  };
  const doc = {
    querySelector: (selector) => {
      if (selector.includes('aria-label="Job Post Details"')) return region;
      if (selector.includes('h1') && selector.includes('vjs-jobtitle')) return null;
      if (selector.includes('jobDescriptionText')) return null;
      return null;
    },
    querySelectorAll: (selector) => {
      if (selector.startsWith('h1,h2')) return [heading];
      if (selector.includes('application/ld')) return [];
      if (selector.includes('skill') || selector.includes('chip') || selector.includes('tag')) return [];
      return [];
    },
  };
  const job = scrapeJob(new URL('https://www.indeed.com/viewjob?jk=fixture'), doc);

  assert.equal(job.title, 'Junior Software Developer');
  assert.equal(job.company, 'MobileIT LLC');
  assert.ok(job.keySkills.some((skill) => skill === 'Python'));
  assert.ok(job.keySkills.some((skill) => skill === 'SQL'));
  assert.ok(job.requirements.join('\n').includes('Python'));
});

test('Glassdoor detail fixtures return title, company and skills', () => {
  const heading = { innerText: 'Skills', textContent: 'Skills', nextElementSibling: null };
  const skillsSection = {
    innerText: 'Python\nSQL\nDocker',
    textContent: 'Python\nSQL\nDocker',
  };
  heading.nextElementSibling = skillsSection;
  const doc = {
    querySelector: (selector) => {
      if (selector.includes('jobDescriptionContent')) {
        return { innerText: 'Skills\nPython\nSQL\nDocker', textContent: 'Skills\nPython\nSQL\nDocker' };
      }
      if (selector.includes('job-title')) {
        return { innerText: 'Senior Software Engineer', textContent: 'Senior Software Engineer' };
      }
      if (selector.includes('employerName')) {
        return { innerText: 'Acme', textContent: 'Acme' };
      }
      return null;
    },
    querySelectorAll: (selector) => {
      if (selector.startsWith('h1,h2')) return [heading];
      if (selector.includes('application/ld')) return [];
      if (selector.includes('skill') || selector.includes('chip') || selector.includes('tag')) return [];
      return [];
    },
  };
  const job = scrapeJob(
    new URL('https://www.glassdoor.com/job-listing/senior-software-engineer-acme-JV_IC123.htm'),
    doc,
  );

  assert.equal(job.title, 'Senior Software Engineer');
  assert.equal(job.company, 'Acme');
  assert.ok(job.keySkills.some((skill) => skill === 'Python'));
  assert.ok(job.keySkills.some((skill) => skill === 'SQL'));
  assert.ok(job.keySkills.some((skill) => skill === 'Docker'));
});
