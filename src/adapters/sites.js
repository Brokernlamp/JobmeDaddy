// Per-site scraping. Each adapter returns { title, company, description } from the live DOM.
// Selectors are best guesses for each ATS and may need updates when the sites change.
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
  matches: (location) =>
    /(^|\.)glassdoor\.[a-z.]+$/.test(location.hostname) && (/\/job-listing\//i.test(location.pathname) || /[?&]jl=/.test(location.search)),
  scrape(doc) {
    return {
      title: text(doc.querySelector('[data-test="job-title"], [class*="JobDetails_jobTitle" i], h1')),
      company: firstLine(doc.querySelector('[data-test="employerName"], [data-test="employer-name"], [class*="compactEmployerName" i]')),
      description: text(doc.querySelector('[data-test="jobDescriptionContent"], [class*="JobDetails_jobDescription" i]')),
    };
  },
};

export const indeed = {
  name: 'indeed',
  // /viewjob (and /m/viewjob) is the full posting. Search pages, including the split-view preview, are listings.
  matches: (location) => /(^|\.)indeed\.com$/.test(location.hostname) && location.pathname.includes('viewjob'),
  scrape(doc) {
    return {
      title: firstLine(doc.querySelector('[data-testid="vj-job-title"], .jobsearch-JobInfoHeader-title, h1')),
      company: firstLine(doc.querySelector('[data-testid="inlineHeader-companyName"], [data-company-name]')),
      // Indeed's current layout has no #jobDescriptionText. The description sits in the parent of the "Job Description" heading.
      description: text(
        doc.querySelector('#jobDescriptionText, [data-testid="jobsDescriptionText"]') ||
          doc.querySelector('[data-testid="vj-job-description-heading"]')?.parentElement,
      ),
    };
  },
};
