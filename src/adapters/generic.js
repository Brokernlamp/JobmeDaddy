// Generic job extraction: JSON-LD JobPosting first (most job boards publish it), then page headings.
// The pure functions below run under Node tests; the DOM wrapper is used by the content script.
import { extractSkills } from '../core/skills.js';

const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" };

/** Converts an HTML job description into plain text with one block per line. */
export function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol|section)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

// Non-numeric amounts such as "Not disclosed" return '' so placeholder text never reads as a salary.
function formatMoney(amount, currency) {
  if (amount === undefined || amount === null || amount === '') return '';
  const number = Number(String(amount).replace(/,/g, ''));
  if (!Number.isFinite(number)) return '';
  const formatted = number.toLocaleString('en-US');
  if (currency === 'USD') return `$${formatted}`;
  return currency ? `${currency} ${formatted}` : formatted;
}

/** Turns a schema.org baseSalary (number, text, or QuantitativeValue) into text such as "$120,000 - $150,000 per year". */
function formatSalary(baseSalary) {
  if (baseSalary === undefined || baseSalary === null) return '';
  if (typeof baseSalary !== 'object') {
    const text = String(baseSalary).trim();
    return /\d/.test(text) ? text : '';
  }
  const value = baseSalary.value && typeof baseSalary.value === 'object' ? baseSalary.value : baseSalary;
  const currency = String(baseSalary.currency || value.currency || '').toUpperCase();
  const unit = value.unitText ? ` per ${String(value.unitText).toLowerCase()}` : '';
  const min = formatMoney(value.minValue, currency);
  const max = formatMoney(value.maxValue, currency);
  if (min && max) return `${min} - ${max}${unit}`;
  if (min) return `${min}+${unit}`;
  const single = formatMoney(value.value, currency);
  return single ? `${single}${unit}` : '';
}

function jsonLdKeySkills(node) {
  const skillParts = [];
  for (const value of [node.skills]) {
    if (typeof value === 'string') skillParts.push(value);
    else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string') skillParts.push(item);
        else if (item && typeof item === 'object') skillParts.push(String(item.name || item.value || '').trim());
      }
    } else if (value && typeof value === 'object') {
      skillParts.push(String(value.name || value.value || '').trim());
    }
  }

  const skillText = htmlToText(skillParts.filter(Boolean).join('\n'));
  const qualificationText = htmlToText(
    typeof node.qualifications === 'string'
      ? node.qualifications
      : Array.isArray(node.qualifications)
        ? node.qualifications.map((item) => typeof item === 'string' ? item : String(item?.name || item?.value || '')).join('\n')
        : String(node.qualifications?.name || node.qualifications?.value || ''),
  );
  const skills = extractSkills(`${skillText}\n${qualificationText}`);
  const raw = skillText
    .split(/[\n,;•|]+/)
    .map((item) => item.replace(/^(?:essential|preferred|required|nice[- ]to[- ]have)\s*:?\s*/i, '').trim())
    .filter((item) => item && item.length <= 80);

  return [...new Map(
    [...skills.map((skill) => [skill.name, skill.name]), ...raw.map((skill) => [skill, skill])],
  ).values()];
}

function findJobPosting(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findJobPosting(child);
      if (found) return found;
    }
    return null;
  }
  const types = [].concat(node['@type'] || []);
  if (types.includes('JobPosting')) {
    const org = node.hiringOrganization || {};
    return {
      title: String(node.title || '').trim(),
      company: String(org.name || '').trim(),
      description: htmlToText(node.description),
      salary: formatSalary(node.baseSalary),
      keySkills: jsonLdKeySkills(node),
    };
  }
  return findJobPosting(node['@graph']);
}

/**
 * @param {string[]} jsonLdTexts Raw text of each <script type="application/ld+json"> tag.
 * @returns {{title: string, company: string, description: string, salary: string} | null}
 */
export function jobFromJsonLd(jsonLdTexts) {
  for (const raw of jsonLdTexts) {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      continue;
    }
    const found = findJobPosting(data);
    if (found && found.description) return found;
  }
  return null;
}

/** DOM wrapper: the JobPosting from JSON-LD on this page, or null. Used for salary and as a fallback for title and company. */
export function readJobJsonLd(doc) {
  const jsonLd = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((node) => node.textContent);
  return jobFromJsonLd(jsonLd);
}

/** DOM wrapper: reads JSON-LD, then falls back to the first heading and the main text. */
export function scrapeGenericDom(doc) {
  const fromLd = readJobJsonLd(doc);
  if (fromLd) return fromLd;

  const main = doc.querySelector('main, [role="main"], article') || doc.body;
  return {
    title: (doc.querySelector('h1')?.innerText || '').trim(),
    company: '',
    description: (main?.innerText || '').trim().slice(0, 20000),
    salary: '',
  };
}
