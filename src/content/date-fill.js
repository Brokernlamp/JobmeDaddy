import {
  dateTextMatches,
  formatForPlaceholder,
  formatIsoDate,
  MONTH_IN_TEXT_RE,
  MONTH_NAME_RE,
  monthIndex,
  monthName,
  parseIsoDate,
} from '../core/form-date.js';
import { clickNode, dispatchBlur, fillNativeSelect, setTextValue, sleep, textControlValue, visible, waitForRender } from './autofill-interaction.js';
import { queryAllDeep } from './form-scanner.js';
import { jmdLog } from './debug-log.js';

const MAX_CALENDAR_STEPS = 1200;
const POPUP_SELECTOR = [
  '[role="dialog"]', '[role="grid"]', '[aria-modal="true"]',
  '[class*="datepicker" i]', '[class*="date-picker" i]', '[class*="calendar" i]',
  '[class*="picker" i]', '[class*="popover" i]', '[class*="popup" i]', '[class*="dropdown" i]',
].join(', ');
const CELL_SELECTOR = 'button, [role="gridcell"], [role="button"], [role="option"], td, li, span, div, p';

const cellText = (node) => String(node.textContent || '').replace(/\s+/g, ' ').trim();
const classOf = (node) => String(node.getAttribute?.('class') || '');
const isDayText = (text) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;
const isYearText = (text) => /^(19|20)\d{2}$/.test(text);

async function settle(node) {
  await waitForRender(node);
  await sleep(20);
}

/** Leaf elements under root whose text passes the test. A wrapper is skipped when one of its children shows the same text. */
function leafCells(root, test) {
  return queryAllDeep(root, CELL_SELECTOR).filter((node) => {
    const text = cellText(node);
    if (!text || !test(text) || !visible(node)) return false;
    return ![...node.children].some((child) => cellText(child) === text);
  });
}

function controlLabel(el) {
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.name ? ` name=${el.name}` : ''}`;
}

function dayCells(popup) {
  return leafCells(popup, isDayText);
}

function isOutsideMonth(node) {
  const holder = node.closest?.('td, [role="gridcell"]') || node;
  if (node.disabled) return true;
  if ([node, holder].some((item) => item.getAttribute?.('aria-disabled') === 'true')) return true;
  return [node, holder].some((item) => /outside|other-month|adjacent|disabled/i.test(classOf(item)));
}

/** Which page of the calendar is showing: day grid, month grid, or year grid. */
function calendarView(popup) {
  if (new Set(dayCells(popup).map((node) => Number(cellText(node)))).size >= 28) return 'days';
  if (leafCells(popup, (text) => MONTH_NAME_RE.test(text)).length >= 12) return 'months';
  if (leafCells(popup, isYearText).length >= 6) return 'years';
  return null;
}

/** The month and year a calendar shows: from its month and year dropdowns, or from its header text such as "March 1995". Null when neither is found. */
function shownMonthYear(popup) {
  const selects = queryAllDeep(popup, 'select');
  const yearSelect = selects.find((select) => [...select.options].some((option) => isYearText(option.text.trim())));
  const monthSelect = selects.find((select) => [...select.options].some((option) => MONTH_NAME_RE.test(option.text.trim())));
  if (yearSelect && monthSelect) {
    const year = Number(yearSelect.selectedOptions[0]?.text.trim());
    const month = monthIndex(monthSelect.selectedOptions[0]?.text);
    return month && year ? { month, year } : null;
  }
  const text = String(popup.innerText || popup.textContent || '').replace(/\s+/g, ' ').slice(0, 300);
  const month = monthIndex((MONTH_IN_TEXT_RE.exec(text) || [])[0]);
  const year = Number((/\b(19|20)\d{2}\b/.exec(text) || [0])[0]);
  return month && year ? { month, year } : null;
}


function headerYearButton(popup) {
  return queryAllDeep(popup, 'button, [role="button"]').find((node) => (
    visible(node) && /\b(19|20)\d{2}\b/.test(cellText(node)) && !isDayText(cellText(node))
  )) || null;
}

/** A previous or next arrow in the calendar. direction is 1 for next, -1 for previous. */
function navButton(popup, direction) {
  const word = direction > 0 ? /next|forward|right/i : /prev|previous|back|left/i;
  const glyphs = direction > 0 ? ['>', '›', '»', '→'] : ['<', '‹', '«', '←'];
  return queryAllDeep(popup, 'button, [role="button"]').find((node) => {
    if (!visible(node) || node.disabled || node.getAttribute('aria-disabled') === 'true') return false;
    const label = `${node.getAttribute('aria-label') || ''} ${node.getAttribute('title') || ''} ${classOf(node)}`;
    return word.test(label) || glyphs.includes(cellText(node));
  }) || null;
}

/** Month or year dropdowns inside the calendar. Returns true when it changed one. */
async function setCalendarSelects(popup, date) {
  let changed = false;
  for (const select of queryAllDeep(popup, 'select').filter(visible)) {
    const options = [...select.options].map((option) => option.text.trim());
    const chosen = select.selectedOptions?.[0]?.text?.trim() || '';
    if (options.some(isYearText)) {
      if (chosen === String(date.year)) continue;
      const result = await fillNativeSelect(select, String(date.year));
      jmdLog('CALENDAR_SELECT', `year dropdown -> ${date.year} ok=${result.ok}`);
      changed = result.ok || changed;
    } else if (options.some((text) => MONTH_NAME_RE.test(text))) {
      if (monthIndex(chosen) === date.month) continue;
      const result = await fillNativeSelect(select, monthName(date.month));
      jmdLog('CALENDAR_SELECT', `month dropdown -> ${monthName(date.month)} ok=${result.ok}`);
      changed = result.ok || changed;
    }
  }
  return changed;
}

/** Moves the open calendar to the target month and year. Works with arrows, header and year/month grids, and dropdowns. */
async function navigateToDate(popup, date) {
  for (let step = 0; step < MAX_CALENDAR_STEPS; step++) {
    const view = calendarView(popup);
    if (view === 'days') {
      if (await setCalendarSelects(popup, date)) {
        await settle(popup);
        continue;
      }
      const shown = shownMonthYear(popup);
      if (!shown) {
        jmdLog('CALENDAR_STUCK', 'day view has no readable month and year');
        return false;
      }
      if (shown.year === date.year && shown.month === date.month) {
        jmdLog('CALENDAR_REACHED', `showing ${monthName(shown.month)} ${shown.year}`);
        return true;
      }
      const yearGap = date.year - shown.year;
      const yearButton = headerYearButton(popup);
      if (yearButton && Math.abs(yearGap) >= 2) {
        jmdLog('CALENDAR_STEP', `showing ${monthName(shown.month)} ${shown.year}, opening year view via header`);
        clickNode(yearButton);
      } else {
        const direction = Math.sign(yearGap * 12 + (date.month - shown.month));
        const nav = navButton(popup, direction);
        if (!nav) {
          jmdLog('CALENDAR_STUCK', `showing ${monthName(shown.month)} ${shown.year}, no ${direction > 0 ? 'next' : 'previous'} arrow`);
          return false;
        }
        jmdLog('CALENDAR_STEP', `showing ${monthName(shown.month)} ${shown.year}, clicking ${direction > 0 ? 'next' : 'previous'} arrow`);
        clickNode(nav);
      }
    } else if (view === 'years') {
      const yearCell = leafCells(popup, (text) => text === String(date.year))[0];
      if (yearCell) {
        jmdLog('CALENDAR_STEP', `year view, clicking ${date.year}`);
        clickNode(yearCell);
      } else {
        const years = leafCells(popup, isYearText).map((node) => Number(cellText(node)));
        const direction = date.year > Math.max(...years) ? 1 : -1;
        const nav = navButton(popup, direction);
        if (!nav) {
          jmdLog('CALENDAR_STUCK', `year view ${years[0]}-${years[years.length - 1]}, no arrow toward ${date.year}`);
          return false;
        }
        jmdLog('CALENDAR_STEP', `year view ${years[0]}-${years[years.length - 1]}, clicking ${direction > 0 ? 'next' : 'previous'} page`);
        clickNode(nav);
      }
    } else if (view === 'months') {
      const monthCell = leafCells(popup, (text) => monthIndex(text) === date.month)[0];
      if (!monthCell) {
        jmdLog('CALENDAR_STUCK', `month view has no ${monthName(date.month)}`);
        return false;
      }
      jmdLog('CALENDAR_STEP', `month view, clicking ${monthName(date.month)}`);
      clickNode(monthCell);
    } else {
      jmdLog('CALENDAR_STUCK', 'no day, month, or year grid found in the popup');
      return false;
    }
    await settle(popup);
  }
  return false;
}

function findDayCell(popup, date) {
  const matches = dayCells(popup).filter((node) => Number(cellText(node)) === date.day && !isOutsideMonth(node));
  const named = matches.find((node) => {
    const label = node.getAttribute('aria-label') || node.closest?.('[aria-label]')?.getAttribute('aria-label') || '';
    return label.includes(String(date.year)) && label.toLowerCase().includes(monthName(date.month).slice(0, 3));
  });
  return named || matches[0] || null;
}

/** Every open calendar near or on the page, smallest first. A calendar counts when it shows a day grid with a month header or dropdowns. */
function findCalendarPopups(el) {
  const isCalendar = (node) => calendarView(node) === 'days' && (shownMonthYear(node) || queryAllDeep(node, 'select').length);
  const candidates = queryAllDeep(el.ownerDocument, POPUP_SELECTOR)
    .filter((node) => node !== el && visible(node) && !node.closest?.('jobmedaddy-panel'))
    .sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);
  const ancestors = [];
  for (let node = el.parentElement, depth = 0; node && depth < 6; node = node.parentElement, depth++) ancestors.push(node);
  return [...new Set([...candidates, ...ancestors])].filter(isCalendar);
}

/** Waits for a calendar that was not open before the click. A calendar left open by an earlier field is ignored. */
async function waitForNewPopup(el, before, attempts = 6) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const fresh = findCalendarPopups(el).find((node) => !before.has(node));
    if (fresh) return fresh;
    await sleep(60);
  }
  return null;
}

function calendarTrigger(el) {
  for (const scope of [el.parentElement, el.parentElement?.parentElement]) {
    const match = [...(scope?.querySelectorAll('button, [role="button"]') || [])].find((node) => (
      visible(node) && /calendar|date|picker/i.test(`${node.getAttribute('aria-label') || ''} ${node.getAttribute('title') || ''} ${classOf(node)}`)
    ));
    if (match) return match;
  }
  return null;
}

async function openCalendar(el) {
  const before = new Set(findCalendarPopups(el));
  el.focus?.();
  jmdLog('CALENDAR_CLICK', `${controlLabel(el)} opening by click`);
  clickNode(el);
  let popup = await waitForNewPopup(el, before);
  if (!popup) {
    const trigger = calendarTrigger(el);
    if (trigger) {
      jmdLog('CALENDAR_CLICK', `${controlLabel(el)} opening by calendar button "${trigger.getAttribute('aria-label') || trigger.title || ''}"`);
      clickNode(trigger);
      popup = await waitForNewPopup(el, before);
    }
  }
  return popup;
}

function dismissCalendar(el) {
  try {
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
  } catch {}
}

async function pickFromCalendar(el, date) {
  const popup = await openCalendar(el);
  if (!popup) {
    jmdLog('CALENDAR_NOT_OPEN', `${controlLabel(el)} no calendar popup appeared`);
    return false;
  }
  jmdLog('CALENDAR_OPEN', `${controlLabel(el)} popup=${popup.tagName.toLowerCase()}${popup.className ? `.${String(popup.className).split(' ')[0]}` : ''}`);
  let picked = false;
  if (await navigateToDate(popup, date)) {
    const day = findDayCell(popup, date);
    jmdLog('CALENDAR_DAY', `${day ? `clicking day ${date.day}` : `day ${date.day} not found in grid`}`);
    if (day) {
      clickNode(day);
      await settle(popup);
      const shown = textControlValue(el);
      picked = dateTextMatches(shown, date);
      jmdLog('CALENDAR_VERIFY', `${controlLabel(el)} shows "${shown.slice(0, 40)}" match=${picked}`);
    }
  }
  dismissCalendar(el);
  return picked;
}

/**
 * Fills a date control with a saved YYYY-MM-DD date. Native date inputs take the value directly.
 * Text date fields get the format their placeholder shows. Calendar widgets are opened, navigated and the day is clicked.
 * @returns {Promise<{ok: true, value: string} | {ok: false, reason: string}>}
 */
export async function fillDateField(el, wanted) {
  jmdLog('DATE_START', `${controlLabel(el)} wanted="${wanted}" readonly=${Boolean(el.readOnly)}`);
  const date = parseIsoDate(wanted);
  if (!date) return { ok: false, reason: 'The saved date must be a full date (YYYY-MM-DD)' };
  const type = String(el.type || '').toLowerCase();
  if (el.tagName === 'INPUT' && (type === 'date' || type === 'month')) {
    const value = type === 'month' ? formatIsoDate(date).slice(0, 7) : formatIsoDate(date);
    setTextValue(el, value);
    await waitForRender(el);
    dispatchBlur(el);
    jmdLog('DATE_NATIVE', `${controlLabel(el)} set ${type} value="${value}" kept=${el.value === value}`);
    return el.value === value ? { ok: true, value: wanted } : { ok: false, reason: 'The date control did not keep the date' };
  }

  let typed = '';
  if (!el.readOnly) {
    typed = formatForPlaceholder(el.getAttribute('placeholder') || '', date) || formatIsoDate(date);
    setTextValue(el, typed);
    await waitForRender(el);
    const kept = textControlValue(el).replace(/\s+/g, '') === typed.replace(/\s+/g, '');
    jmdLog('DATE_TYPED', `${controlLabel(el)} typed "${typed}" kept=${kept}`);
    if (kept) {
      dispatchBlur(el);
      return { ok: true, value: wanted };
    }
  }

  if (await pickFromCalendar(el, date)) {
    dispatchBlur(el);
    jmdLog('DATE_RESULT', `${controlLabel(el)} ok=true via calendar`);
    return { ok: true, value: wanted };
  }
  if (typed && textControlValue(el) === typed) setTextValue(el, '');
  jmdLog('DATE_RESULT', `${controlLabel(el)} ok=false calendar did not accept ${wanted}`);
  return { ok: false, reason: 'The date picker did not accept the date. Pick it manually.' };
}
