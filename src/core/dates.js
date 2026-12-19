// Date helpers for resume ranges such as "Jan 2020 – Present", "2018 - 2021" or "03/2019 to 06/2021".

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const MONTH_PATTERN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const YEAR_PATTERN = '(?:19|20)\\d{2}';
const MONTH_YEAR = `(?:${MONTH_PATTERN}\\s*,?\\s*)?${YEAR_PATTERN}`;
const NUMERIC_MONTH_YEAR = '\\d{1,2}/(?:19|20)\\d{2}';
const DATE_TOKEN = `(?:${MONTH_YEAR}|${NUMERIC_MONTH_YEAR})`;
const PRESENT_TOKEN = '(?:present|current|now|today)';
const SEPARATOR = '\\s*(?:-|–|—|to|until)\\s*';

const DATE_RANGE_RE = new RegExp(`(${DATE_TOKEN})${SEPARATOR}(${DATE_TOKEN}|${PRESENT_TOKEN})`, 'i');

function parsePoint(token, isEnd) {
  const text = token.trim().toLowerCase();
  if (/^(present|current|now|today)$/.test(text)) return 'present';

  const numeric = text.match(/^(\d{1,2})\/((?:19|20)\d{2})$/);
  if (numeric) return { year: Number(numeric[2]), month: Number(numeric[1]) };

  const yearMatch = text.match(/(?:19|20)\d{2}/);
  if (!yearMatch) return null;
  const year = Number(yearMatch[0]);

  const monthMatch = text.match(new RegExp(`^(${MONTH_PATTERN})`, 'i'));
  const month = monthMatch ? MONTH_NAMES.indexOf(monthMatch[1].slice(0, 3).toLowerCase()) + 1 : isEnd ? 12 : 1;
  return { year, month };
}

/**
 * Finds the first date range in a line.
 * Returns { start, end, raw, index, startText, endText } or null.
 * `end` is 'present' when the role is still ongoing.
 */
export function parseDateRange(line) {
  const match = String(line || '').match(DATE_RANGE_RE);
  if (!match) return null;

  const start = parsePoint(match[1], false);
  const end = parsePoint(match[2], true);
  if (!start || start === 'present' || !end) return null;

  return {
    start,
    end,
    raw: match[0],
    index: match.index,
    startText: match[1].trim(),
    endText: match[2].trim(),
  };
}

/** Removes the first date range from a line, plus the separators and brackets left around it. */
export function stripDateRange(line) {
  const text = String(line || '');
  const range = parseDateRange(text);
  if (!range) return text.trim();
  const before = text.slice(0, range.index);
  const after = text.slice(range.index + range.raw.length);
  return `${before} ${after}`
    .replace(/[()[\]]/g, ' ')
    .replace(/\s+[|,–—-]\s*$/, '')
    .replace(/^\s*[|,–—-]\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function toMonthIndex(point) {
  return point.year * 12 + (point.month - 1);
}

/**
 * Total years covered by a list of date ranges. Overlapping ranges are counted once.
 * Ranges that end at 'present' run until `now`. Returns null when there are no ranges.
 */
export function totalYearsFromRanges(ranges, now = new Date()) {
  const nowIndex = now.getFullYear() * 12 + now.getMonth();
  const intervals = ranges
    .map((range) => {
      const start = toMonthIndex(range.start);
      const end = range.end === 'present' ? nowIndex : toMonthIndex(range.end);
      return end >= start ? [start, end + 1] : null;
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0]);

  if (intervals.length === 0) return null;

  let totalMonths = 0;
  let [currentStart, currentEnd] = intervals[0];
  for (const [start, end] of intervals.slice(1)) {
    if (start <= currentEnd) {
      currentEnd = Math.max(currentEnd, end);
    } else {
      totalMonths += currentEnd - currentStart;
      [currentStart, currentEnd] = [start, end];
    }
  }
  totalMonths += currentEnd - currentStart;

  return Math.round((totalMonths / 12) * 10) / 10;
}
