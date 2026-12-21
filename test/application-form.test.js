import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplicationPage, looksLikeApplicationPage } from '../src/adapters/application-form.js';
import { glassdoor, indeed } from '../src/adapters/sites.js';
import { scrapeJob } from '../src/adapters/index.js';

const base = { url: 'https://example.com/blog/post', title: 'Our blog', fieldCount: 5, hasPassword: false, hasResumeField: false, hasJobPostingJsonLd: false };

test('isApplicationPage accepts a job URL with enough fields', () => {
  assert.equal(isApplicationPage({ ...base, url: 'https://jobs.acme.com/openings/123/apply' }), true);
});

test('isApplicationPage accepts an explicit apply URL with one real field', () => {
  assert.equal(isApplicationPage({ ...base, url: 'https://careers.acme.com/job/123/apply/email', fieldCount: 1 }), true);
});

test('application scan tolerates malformed or function-like input type values', () => {
  const element = {
    tagName: 'INPUT',
    type: () => 'text',
    name: 'email',
    id: 'email',
    labels: null,
    closest: () => null,
    getClientRects: () => [{}],
    getAttribute: () => null,
  };
  const doc = {
    title: 'Job application form',
    body: { innerText: 'Email Address' },
    querySelector: () => null,
    querySelectorAll: (selector) => {
      if (selector === 'input, textarea, select') return [element];
      return [];
    },
  };
  assert.equal(looksLikeApplicationPage(
    { href: 'https://careers.acme.com/job/123/apply', hostname: 'careers.acme.com' },
    doc,
  ), true);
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
  assert.equal(isApplicationPage({ ...base, url: 'https://jobs.acme.com/blog', fieldCount: 0 }), false);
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

test('Indeed split-view search URL is detected only when the detail region is present', () => {
  const splitViewUrl = new URL('https://www.indeed.com/jobs?q=software+engineer&l=Remote&vjk=ddcf4f383c18ffd6');
  const region = { innerText: 'Job Post Details', textContent: 'Job Post Details' };
  const doc = {
    querySelector: (selector) => selector.includes('Job Post Details') ? region : null,
  };
  assert.equal(indeed.matches(splitViewUrl, doc), true);
  assert.equal(indeed.matches(splitViewUrl, { querySelector: () => null }), false);
});

test('Glassdoor split-view search URL is detected from the Job Description heading', () => {
  const splitViewUrl = new URL('https://www.glassdoor.co.in/Job/software-engineer-jobs-SRCH_KO0,17.htm');
  const headings = [
    { innerText: 'Software Engineer', textContent: 'Software Engineer' },
    { innerText: 'Job Description', textContent: 'Job Description' },
  ];
  const doc = {
    querySelectorAll: (selector) => selector.startsWith('h1,h2') ? headings : [],
  };
  assert.equal(glassdoor.matches(splitViewUrl, doc), true);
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
