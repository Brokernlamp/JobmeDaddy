// Per-site scraping. Each adapter returns { title, company, description } from the live DOM.
// Selectors are best guesses for each ATS and may need updates when the sites change.
import { extractSkills } from '../core/skills.js';

const text = (node) => (node ? node.innerText || node.textContent || '' : '').trim();

export const greenhouse = {
  name: 'greenhouse',
  matches: (location, doc) => /(^|\.)greenhouse\.io$/.test(location.hostname) || !!doc.querySelector('#grnhse_app, #app_body'),
  scrape(doc) {
    return {
      title: text(doc.querySelector('.app-title, h1.app-title, h1')),
      company: text(doc.querySelector('.company-name')).replace(/^at\s+/i, ''),
      description: text(doc.querySelector('#content, #app_body, .content')),
    };
  },
};

export const lever = {
  name: 'lever',
  matches: (location) => /(^|\.)lever\.co$/.test(location.hostname),
  scrape(doc, location) {
    const slug = location.pathname.split('/').filter(Boolean)[0] || '';
    return {
      title: text(doc.querySelector('.posting-headline h2, h2')),
      company: doc.querySelector('.main-header-logo img')?.alt || slug.replace(/[-_]+/g, ' '),
      description: text(doc.querySelector('.posting-page, .section-wrapper.page-full-width')),
    };
  },
};

// Naukri and Indeed class names are partly hashed, so these use substring matches.
// Search pages are not matched here; listings.js handles them.
const firstLine = (node) => text(node).split('\n')[0].trim();

function sectionAfterHeading(doc, patterns) {
  const headings = doc.querySelectorAll(
    'h1,h2,h3,h4,h5,h6,[role="heading"],[data-testid*="heading" i],[class*="heading" i]',
  );
  for (const heading of headings) {
    if (!patterns.test(text(heading))) continue;
    const sibling = heading.nextElementSibling;
    if (!sibling) continue;
    const parts = [];
    let current = sibling;
    for (let index = 0; current && index < 20; index += 1, current = current.nextElementSibling) {
      const tag = String(current.tagName || '').toLowerCase();
      if (tag.match(/^h[1-6]$/) || current.getAttribute?.('role') === 'heading') break;
      const value = text(current);
      if (value) parts.push(value);
    }
    const value = parts.join('\n').trim();
    if (value.length >= 20) return value;
  }
  return '';
}

function hasHeading(doc, patterns) {
  if (!doc?.querySelectorAll) return false;
  const headings = doc.querySelectorAll(
    'h1,h2,h3,h4,h5,h6,[role="heading"],[data-testid*="heading" i],[class*="heading" i]',
  );
  for (const heading of headings) {
    if (patterns.test(text(heading))) return true;
  }
  return false;
}

function readKeySkills(doc) {
  const explicit = [...doc.querySelectorAll(
    '[data-test*="skill" i],[data-testid*="skill" i],[class*="skill" i],[class*="key-skill" i],[class*="chip" i],[class*="tag" i]',
  )];
  const values = explicit
    .map(text)
    .flatMap((value) => value.split(/[\n,;•|]+/))
    .map((value) => value.replace(/^(?:essential|preferred|required|nice[- ]to[- ]have)\s*:?\s*/i, '').trim())
    .filter((value) => value.length >= 2 && value.length <= 80);

  const section = sectionAfterHeading(doc, /\b(skills|requirements|qualifications|what you(?:'|’)ll need)\b/i);
  if (section) values.push(...extractSkills(section).map((skill) => skill.name));

  return [...new Map(values.filter(Boolean).map((value) => [value.toLowerCase(), value])).values()].slice(0, 40);
}

export const naukri = {
  name: 'naukri',
  matches: (location) => /(^|\.)naukri\.com$/.test(location.hostname) && location.pathname.includes('job-listings'),
  scrape(doc) {
    return {
      title: text(doc.querySelector('[class*="jd-header-title"], h1')),
      company: firstLine(doc.querySelector('[class*="jd-header-comp-name"]')),
      description: text(doc.querySelector('[class*="job-desc-container"], [class*="job-desc"]')),
      // Naukri lists the skills as chips under "Key Skills", outside the description text.
      keySkills: [...doc.querySelectorAll('[class*="key-skill"] [class*="chip"]')].map(text).filter(Boolean),
    };
  },
};

// Glassdoor's class names are hashed, so the data-test attributes come first. A split view on a search page (?jl=<id>) shows one posting.
export const glassdoor = {
  name: 'glassdoor',
  matches: (location, doc) =>
    /(^|\.)glassdoor\.[a-z.]+$/.test(location.hostname) &&
    (/\/job-listing\//i.test(location.pathname) ||
      /\/partner\/jobListing\.htm/i.test(location.pathname) ||
      /(?:\/Job\/.*-JV_|[?&](?:jl|guid|jobid)=)/i.test(`${location.pathname}${location.search}`) ||
      hasHeading(doc, /\bjob description\b/i)),
  scrape(doc) {
    const description = text(
      doc.querySelector(
        '[data-test="jobDescriptionContent"], [data-test="description"], [data-testid="jobDescription"], ' +
        '[class*="JobDetails_jobDescription" i], [class*="jobDescriptionContent" i], [id*="JobDescription" i]',
      ),
    ) || sectionAfterHeading(doc, /\b(job description|description|about the role|role overview)\b/i);
    return {
      title: text(doc.querySelector(
        '[data-test="job-title"], [data-test="jobTitle"], [data-testid="job-title"], [class*="JobDetails_jobTitle" i], h1',
      )),
      company: firstLine(doc.querySelector(
        '[data-test="employerName"], [data-test="employer-name"], ' +
        '[class*="compactEmployerName" i], [class*="EmployerProfile_employerName" i], ' +
        'a[href*="/Overview/"] h4, h4',
      )),
      description,
      keySkills: readKeySkills(doc),
    };
  },
};

export const indeed = {
  name: 'indeed',
  // Country-specific Indeed domains and both viewjob and /jobs/view detail URLs are supported.
  matches: (location, doc) =>
    /(^|\.)indeed\.[a-z.]+$/.test(location.hostname) &&
    (/\/(?:viewjob|jobs\/view|job)\//i.test(location.pathname) ||
      /[?&]jk=/i.test(location.search) ||
      (/[?&]vjk=/i.test(location.search) &&
        !!doc?.querySelector('[aria-label="Job Post Details"], [role="region"][aria-label*="Job" i], [data-testid="jobsearch-JobInfoHeader-title"]'))),
  scrape(doc) {
    const detail = doc.querySelector('[aria-label="Job Post Details"], [role="region"][aria-label*="Job" i]');
    const description = text(
      doc.querySelector('#jobDescriptionText, [data-testid="jobsDescriptionText"], [data-testid="jobDescriptionText"]'),
    ) ||
      sectionAfterHeading(doc, /\b(full job description|job description|description)\b/i) ||
      text(doc.querySelector('[data-testid="vj-job-description-heading"]')?.parentElement);
    return {
      title: firstLine(
        detail?.querySelector('h5, [data-testid="jobTitle"], [data-testid="vjs-jobtitle"]') ||
        doc.querySelector('[data-testid="vj-job-title"], [data-testid="jobTitle"], [data-testid="vjs-jobtitle"], .jobsearch-JobInfoHeader-title, h1'),
      ),
      company: firstLine(
        detail?.querySelector('a[href*="/cmp/"], [data-testid="inlineHeader-companyName"]') ||
        doc.querySelector('[data-testid="inlineHeader-companyName"], [data-testid="company-name"], [data-company-name], a[href*="/cmp/"]'),
      ),
      description,
      keySkills: readKeySkills(doc),
    };
  },
};
