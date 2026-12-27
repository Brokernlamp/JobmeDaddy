// Date helpers for application forms: read a saved YYYY-MM-DD date, build the typed format a field asks for,
// and check the text a date control shows. Pure logic, no DOM access.
const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const MONTH_PATTERN = '(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)';

/** Matches a whole month name or abbreviation, such as "Mar", "March" or "Sept.". */
export const MONTH_NAME_RE = new RegExp(`^${MONTH_PATTERN}\\.?$`, 'i');

/** Finds a month name inside a longer text, such as a calendar header like "March 1995". */
export const MONTH_IN_TEXT_RE = new RegExp(`\\b${MONTH_PATTERN}\\b`, 'i');

/** Returns 1-12 for a month name or abbreviation, or 0 when the text is not a month. */
export function monthIndex(text) {
  const word = String(text || '').trim().toLowerCase();
  if (!MONTH_NAME_RE.test(word)) return 0;
  return MONTH_NAMES.findIndex((name) => name.startsWith(word.slice(0, 3))) + 1;
}

export function monthName(month) {
  return MONTH_NAMES[month - 1] || '';
}

/** Parses a strict YYYY-MM-DD date that exists on the calendar. Returns {year, month, day} or null. */
export function parseIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function formatIsoDate(date) {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

/**
 * Builds the text a typed date field expects from its placeholder, such as "DD/MM/YYYY" or "MM-DD-YY".
 * Returns '' when the placeholder does not describe a day, month and year in a clear order.
 */
export function formatForPlaceholder(placeholder, date) {
  const match = /^([dmy]+)([^a-z]+)([dmy]+)([^a-z]+)([dmy]+)$/i.exec(String(placeholder || '').trim());
  if (!match || match[2] !== match[4]) return '';
  const tokens = [match[1], match[3], match[5]];
  const kinds = tokens.map((token) => token[0].toLowerCase());
  if (new Set(kinds).size !== 3 || !['d', 'm', 'y'].every((kind) => kinds.includes(kind))) return '';
  const parts = tokens.map((token) => {
    const kind = token[0].toLowerCase();
    if (kind === 'd') return String(date.day).padStart(2, '0');
    if (kind === 'm') return String(date.month).padStart(2, '0');
    const year = String(date.year);
    return token.length === 2 ? year.slice(-2) : year;
  });
  return parts.join(match[2]);
}

/**
 * True when the text a date control shows names the same day, month and year.
 * Accepts numeric orders such as 15/03/1995 or 03-15-1995 and names such as "Mar 15, 1995".
 */
export function dateTextMatches(text, date) {
  const value = String(text || '').toLowerCase();
  const numbers = (value.match(/\d+/g) || []).map(Number);
  const name = monthName(date.month);
  const hasMonth = numbers.includes(date.month) || value.includes(name) || value.includes(name.slice(0, 3));
  return numbers.includes(date.year) && numbers.includes(date.day) && hasMonth;
}
