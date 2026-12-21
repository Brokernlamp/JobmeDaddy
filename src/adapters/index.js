import { glassdoor, greenhouse, lever, naukri, indeed } from './sites.js';
import { scrapeGenericDom, readJobJsonLd } from './generic.js';
import { isListingPage } from './listings.js';
import { parseJobText } from '../core/job-text.js';
import { extractSkills } from '../core/skills.js';

const ADAPTERS = [greenhouse, lever, naukri, indeed, glassdoor];

/**
 * Scrapes the current document. Site adapters win. On a search results page (no single posting) the result has kind 'listing'.
 * Otherwise the generic extractor (JSON-LD, then page text) is the fallback. JSON-LD also fills any title, company, or salary the chosen source left empty.
 */
export function scrapeJob(location, doc) {
  const adapter = ADAPTERS.find((candidate) => candidate.matches(location, doc));
  let raw = adapter ? adapter.scrape(doc, location) : null;
  let source = adapter ? adapter.name : 'generic';
  if (!raw || !raw.description) {
    // Generic text from a results page would be the whole list, so report it as a listing instead.
    if (isListingPage(location, doc)) return listingPageJob(location);
    raw = scrapeGenericDom(doc);
    source = 'generic';
  }

  const structured = readJobJsonLd(doc);
  const description = raw.description || structured?.description || '';
  const parsed = parseJobText(description);
  // Site-listed skills (e.g. Naukri Key Skills) are requirements even when the description text does not repeat them.
  const keySkills = [...new Map(
    [
      ...(raw.keySkills || []),
      ...(structured?.keySkills || []),
      ...extractSkills(description).map((skill) => skill.name),
    ].filter(Boolean).map((skill) => [String(skill).trim().toLowerCase(), String(skill).trim()]),
  ).values()];
  return {
    kind: 'job',
    url: location.href,
    source,
    title: raw.title || structured?.title || '',
    company: raw.company || structured?.company || '',
    pageText: description,
    ...parsed,
    requirements: [...parsed.requirements, ...keySkills],
    keySkills,
    salary: parsed.salary || structured?.salary || '',
  };
}

function listingPageJob(location) {
  return {
    kind: 'listing',
    url: location.href,
    source: 'listing',
    title: '',
    company: '',
    pageText: '',
    description: '',
    requirements: [],
    niceToHave: [],
    responsibilities: [],
    yearsRequired: null,
    salary: '',
  };
}
