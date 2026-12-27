// DOM builders for the side panel. Every string goes through textContent, so page or resume text can't inject markup.
import { labelFor } from '../core/matching.js';
import { LEARNED_DRAG_TYPE } from '../core/learned.js';
import { MIN_SAMPLE, STATUS_LABELS } from '../core/selection.js';

export function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function listBlock(title, items, emptyText = 'None') {
  const block = el('div', '', 'block');
  block.append(el('h3', title));
  if (!items.length) {
    block.append(el('p', emptyText, 'muted'));

  } else {
    const ul = el('ul');
    for (const item of items) ul.append(el('li', item));
    block.append(ul);
  }
  return block;
}

export function jobNodes(job) {
  const nodes = [el('h2', job.title || 'Untitled role'), el('p', job.company || 'Company not found', 'muted')];
  if (job.salary) nodes.push(el('p', `Salary: ${job.salary}`));
  if (job.yearsRequired) nodes.push(el('p', `Experience asked: ${job.yearsRequired}+ years`));
  nodes.push(responsibilitiesNode(job.responsibilities || []));
  return nodes;
}

// Long lists start collapsed so the score and Apply controls stay near the top of the panel.
function responsibilitiesNode(items) {
  if (!items.length) {
    return listBlock('Responsibilities', items, 'Not listed under a heading on this page. See the job description.');
  }
  const list = el('ul');
  for (const item of items) list.append(el('li', item));
  const details = el('details', '', 'responsibilities');
  details.open = items.length <= 3;
  details.append(el('summary', `Responsibilities (${items.length})`), list);
  return details;
}


const SCORE_CLASS = {
  'Strong match': 'score-strong',
  'Good match': 'score-good',
  'Partial match': 'score-partial',
  'Weak match': 'score-weak',
};

/** A labelled bar for one part of the score. A null score shows "n/a" and an empty track. */
function meterNode(name, score, detail) {
  const wrap = el('div', '', 'meter');
  const head = el('div', '', 'meter-head');
  head.append(el('span', name), el('span', score === null ? 'n/a' : `${score}%`, 'meter-value'));
  const track = el('div', '', 'meter-track');
  track.setAttribute('role', 'meter');
  track.setAttribute('aria-label', name);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  const fill = el('div', '', `meter-fill ${score === null ? '' : SCORE_CLASS[labelFor(score)]}`.trim());
  if (score !== null) {
    track.setAttribute('aria-valuenow', String(score));
    fill.style.width = `${score}%`;
  }
  track.append(fill);
  wrap.append(head, track);
  if (detail) wrap.append(el('p', detail, 'muted'));
  return wrap;
}

/** Labelled chips for matched, missing, or transferable skills. */
function chipBlock(title, items, chipClass) {
  const block = el('div', '', 'block');
  block.append(el('h3', title));
  if (!items.length) {
    block.append(el('p', 'None', 'muted'));
  } else {
    const ul = el('ul', '', 'chips');
    for (const item of items) ul.append(el('li', item, `chip ${chipClass}`));
    block.append(ul);
  }
  return block;
}

export function scoreNodes(result) {
  const { breakdown } = result;
  const header = el('div', '', `score-header ${SCORE_CLASS[result.label] || ''}`.trim());
  header.append(el('span', String(result.score), 'score-number'), el('span', result.label, 'score-label'));

  const skills = breakdown.skills;
  const skillDetail = skills.score === null
    ? 'No skill requirements found on this page'
    : `${skills.matched.length} matched, ${skills.missing.length} missing`;
  const experience = breakdown.experience;
  const experienceParts = [];
  if (experience.resumeYears != null && experience.requiredYears != null) {
    experienceParts.push(`${experience.resumeYears} yrs vs ${experience.requiredYears} required`);
  }
  const { seniority } = experience;
  if (seniority.resumeLevel && seniority.jobLevel) {
    experienceParts.push(`${seniority.resumeLevel} vs ${seniority.jobLevel} role`);
  }
  const expScore = experience.score;
  const titleScore = breakdown.title?.score ?? null;
  let relevancyScore = null;
  if (expScore !== null && titleScore !== null) relevancyScore = Math.round(expScore * 0.625 + titleScore * 0.375);
  else if (expScore !== null) relevancyScore = expScore;
  else if (titleScore !== null) relevancyScore = titleScore;

  if (titleScore !== null) experienceParts.push(`title ${titleScore}%`);
  const experienceLine = experienceParts.length ? experienceParts.join(' · ') : 'Could not be compared';

  const nodes = [
    header,
    meterNode('Skills', skills.score, skillDetail),
    meterNode('Experience & Relevancy', relevancyScore, experienceLine),
    chipBlock('Matched skills', skills.matched, 'chip-match'),
    chipBlock('Missing requirements', skills.missing, 'chip-missing'),
    chipBlock('Transferable skills', skills.transferable, 'chip-transfer'),
  ];
  for (const note of result.notes) nodes.push(el('p', note, 'muted'));
  return nodes;
}

/** A collapsible report section. Empty sections show "None" so the user can see nothing was missed. */
function reportSection(title, items, open) {
  const node = el('details', '', 'report-section');
  node.open = open;
  node.append(el('summary', `${title} (${items.length})`));
  if (!items.length) {
    node.append(el('p', 'None', 'muted'));
  } else {
    const ul = el('ul');
    for (const item of items) ul.append(el('li', item));
    node.append(ul);
  }
  return node;
}

export function renderAutofillTodo(items = [], busy = false, onFocus = null) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const completed = items.filter((item) => item.status === 'success').length;
  const rate = Math.round((completed / items.length) * 100);
  const progress = el('div', '', 'apply-progress');
  progress.append(
    el('div', 'Application checklist', 'apply-progress-title'),
    el('div', `${rate}% complete`, 'apply-progress-rate'),
  );
  const track = el('div', '', 'apply-progress-track');
  const fill = el('div', '', 'apply-progress-fill');
  fill.style.width = `${rate}%`;
  track.append(fill);
  progress.append(track);

  const list = el('ul', '', 'todo-list');
  for (const item of items) {
    const jumpable = Boolean(onFocus) && item.status === 'needs_review';
    const row = el('li', '', `todo-item todo-${item.status || 'pending'}${jumpable ? ' todo-jump' : ''}`);
    const marker = el('span', '', 'todo-marker');
    marker.setAttribute('role', 'img');
    if (item.status === 'filling' || (busy && item.status === 'pending')) {
      marker.className = 'todo-spinner';
      marker.setAttribute('aria-label', 'In progress');
    } else if (item.status === 'success') {
      marker.textContent = '✓';
      marker.setAttribute('aria-label', 'Complete');
    } else if (item.status === 'failed') {
      marker.textContent = '×';
      marker.setAttribute('aria-label', 'Failed');
    } else if (item.status === 'needs_review') {
      marker.textContent = '!';
      marker.setAttribute('aria-label', 'Needs your review');
    } else if (item.status === 'skipped') {
      marker.textContent = '–';
      marker.setAttribute('aria-label', 'Not filled automatically');
    } else {
      marker.setAttribute('aria-label', 'Not started');
    }
    const text = el('div', '', 'todo-text');
    text.append(el('span', item.label));
    if (item.reason) text.append(el('small', item.reason, 'muted'));
    if (jumpable) {
      text.append(el('small', 'Click to open this field and fill it yourself', 'todo-jump-hint'));
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.addEventListener('click', () => onFocus(item.label, item.page));
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onFocus(item.label, item.page);
        }
      });
    }
    row.append(marker, text);
    list.append(row);
  }
  return [progress, list];
}

export function reportNodes(report, { onFocus = null } = {}) {
  const todoNodes = renderAutofillTodo(Array.isArray(report?.todo) ? report.todo : [], report?.busy === true, onFocus);
  const aiErrorNodes = [...new Set(Array.isArray(report?.aiErrors) ? report.aiErrors.filter(Boolean) : [])].map((message) => {
    const alert = el(
      'p',
      `AI autofill issue: ${message} Fields without a verified answer were left for your review; other fields may still have been filled.`,
      'error',
    );
    alert.setAttribute('role', 'alert');
    return alert;
  });
  // A field that failed to fill is shown under Needs review, so it is never a separate Failed card.
  const reviewItems = [...(report.needsReview || []), ...(report.failed || [])];
  const filledCount = report.success?.length ?? ((report.filled || []).length + (report.chatFilled || []).length);
  const reviewCount = reviewItems.length || (((report.review || []).length + (report.chatReview || []).length));
  const counts = el('div', '', 'report-summary');
  const cells = [
    [filledCount, 'Success'],
    [reviewCount, 'Needs review'],
    [(report.learned || []).length, 'From saved answers'],
    [(report.drafted || []).length, 'Drafted'],
  ];
  for (const [count, label] of cells) {
    const cell = el('div', '', 'report-cell');
    cell.append(el('span', String(count), 'report-count'), el('span', label, 'muted'));
    counts.append(cell);
  }
  const filled = [
    ...(report.filled || []),
    ...(report.drafted || []).map((label) => `${label} (draft, edit it)`),
    ...(report.chatFilled || []).map((question) => `Chat: "${question}" (typed, press Send yourself)`),
  ];
  const review = [...(report.review || []), ...(report.chatReview || []).map((question) => `Chat: "${question}"`)];
  const needsReviewDetails = reviewItems.map((item) => `${item.label}: ${item.reason}`);
  return [
    ...todoNodes,
    ...aiErrorNodes,
    counts,
    reportSection('Filled', filled, true),
    reportSection('Needs review', needsReviewDetails, needsReviewDetails.length > 0),
    reportSection('Needs your input', review, review.length > 0),
    reportSection('Skipped on purpose (sensitive)', (report.skipped || []).map((item) => `${item.label || 'Unlabeled'} (${item.reason})`), false),
    el('p', 'Check everything, then press Submit yourself. The extension never submits.', 'muted'),
  ];
}

/** Ranked job cards for a search results page. Links are only added for http(s) URLs. */
export function listingNodes(listing, { sorted }) {
  const items = [...listing.listings].sort((a, b) => (sorted ? 0 : a.index - b.index));
  const scored = items.filter((item) => item.score !== null).length;
  const summary = el('p', `${items.length} jobs on this page, ${scored} scored. ${sorted ? 'Sorted by match.' : 'Original page order.'}`, 'muted');
  const nodes = [summary];
  if (listing.hidden) nodes.push(el('p', `${listing.hidden} hidden on the page by your filter. They appear faded here.`, 'muted'));
  const note = el('p', scored === 0
    ? 'These cards show no skill text, so nothing could be scored from the list. Open a job to see its full score.'
    : 'Scores are quick estimates from the card text. Open a job for the full score. After scrolling for more jobs, press the button again.', 'muted');
  const list = el('ol', '', 'listing-list');

  for (const item of items) {
    const row = el('li', '', item.filtered ? 'listing-item listing-hidden' : 'listing-item');
    const badge = el('span', item.score === null ? '–' : String(item.score), `listing-score ${SCORE_CLASS[item.label] || 'score-unknown'}`);
    const body = el('div', '', 'listing-body');
    const title = /^https?:\/\//.test(item.url || '') ? el('a', item.title || 'Untitled role', 'listing-title') : el('span', item.title || 'Untitled role', 'listing-title');
    if (title.tagName === 'A') {
      title.href = item.url;
      title.target = '_blank';
      title.rel = 'noopener noreferrer';
    }
    const meta = [item.company, item.location, item.salary].filter(Boolean).join(' · ');
    body.append(title, el('p', meta || 'Details not shown', 'muted'));
    if (item.matched.length) body.append(el('p', `Matches: ${item.matched.slice(0, 6).join(', ')}`, 'listing-matched'));
    if (item.missing.length) body.append(el('p', `Missing: ${item.missing.slice(0, 4).join(', ')}`, 'muted'));
    row.append(badge, body);
    list.append(row);
  }
  return [...nodes, note, list];
}

/**
 * Skills the job asks for that the resume does not list. "addable" ones the resume already describes can be added with one click.
 * Others are only a caution, since the extension never invents skills.
 * @param {{addable: string[], gaps: string[]}} gap
 * @param {{addSkills: () => void}} handlers
 */
export function skillGapNodes({ addable, gaps }, handlers) {
  if (!addable.length && !gaps.length) return [];
  const block = el('div', '', 'skill-gap');
  block.append(el('h3', 'Skills this job asks for'));
  if (addable.length) {
    block.append(el('p', `Your resume mentions these, but your skills list leaves them out: ${addable.join(', ')}.`));
    block.append(button(`Add ${addable.length} to my skills`, handlers.addSkills, 'primary secondary'));
  }
  if (gaps.length) {
    block.append(el('p', `Not in your resume: ${gaps.join(', ')}. Only add these in Options if they are really true for you.`, 'muted'));
  }
  return [block];
}

function button(label, onClick, className = 'link') {
  const node = el('button', label, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function statusSelect(app, onChange) {
  const select = el('select', '', 'select');
  select.setAttribute('aria-label', `Status for ${app.title}`);
  for (const [value, label] of Object.entries(STATUS_LABELS)) {
    const option = el('option', label);
    option.value = value;
    select.append(option);
  }
  select.value = app.status;
  select.addEventListener('change', () => onChange(app.id, select.value));
  return select;
}

/**
 * Tracker for the job on this page: a "Mark as applied" button, or the saved status, plus how similar jobs turned out.
 * @param {{job: object|null, result: object|null, tracked: object|null, history: object}} state
 * @param {{markApplied: () => void, setStatus: (id: string, status: string) => void}} handlers
 */
export function trackerNodes({ job, result, tracked, history }, handlers) {
  const nodes = [];
  if (tracked) {
    const row = el('div', '', 'tracked-row');
    row.append(el('p', `Tracked as applied on ${formatDate(tracked.appliedAt)}. Change the status when you hear back.`, 'muted'));
    row.append(statusSelect(tracked, handlers.setStatus));
    nodes.push(row);
  } else {
    nodes.push(el('p', 'After you submit the application yourself, press this to track it.', 'muted'));
    nodes.push(button('Mark as applied', handlers.markApplied, 'primary secondary'));
  }

  if (result && history.label) {
    const note = el('p', '', 'history');
    note.textContent = history.enough
      ? `Jobs you rated "${history.label}" before: ${history.selected} of ${history.decided} got an interview or offer (${history.rate}%).`
      : `Not enough history for "${history.label}" yet. Rates appear after ${history.minSample} applications with a result in this band (you have ${history.decided}).`;
    nodes.push(note);
  }
  return nodes;
}

function bandBlock(bands) {
  const block = el('div', '', 'block');
  block.append(el('h3', 'By match score'));
  const list = el('ul', '', 'band-list');
  for (const band of bands) {
    const item = el('li');
    const value = band.rate === null ? 'no results yet' : `${band.rate}% (${band.selected} of ${band.decided})`;
    item.append(el('span', band.label), el('span', value, 'muted'));
    list.append(item);
  }
  block.append(list);
  return block;
}

const RECENT_LIMIT = 8;

function appTitleNode(app) {
  const title = el('div', '', 'app-title');
  if (app.url) {
    const link = document.createElement('a');
    link.className = 'app-link';
    link.href = app.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = app.title || app.url;
    title.append(link);
  } else {
    title.append(el('span', app.title));
  }
  return title;
}

function appHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function recentBlock(apps, handlers) {
  const list = el('ul', '', 'app-list');
  for (const app of apps.slice(0, RECENT_LIMIT)) {
    const row = el('li', '', 'app-row');
    const head = el('div', '', 'app-head');
    const meta = [app.company, formatDate(app.appliedAt), app.score === null ? null : `Match ${app.score}`].filter(Boolean).join(' · ');
    const title = appTitleNode(app);
    if (meta) title.append(el('p', meta, 'muted'));
    const remove = button('Remove', () => handlers.remove(app.id), 'link danger');
    remove.setAttribute('aria-label', `Remove ${app.title} from your applications`);
    head.append(title, remove);
    row.append(head, statusSelect(app, handlers.setStatus));
    list.append(row);
  }
  return list;
}

/**
 * The Recent tab: the latest applications with status and remove controls. Newest first.
 * @param {object[]} apps Newest first.
 */
export function recentNodes(apps, handlers) {
  if (!apps.length) {
    return [el('p', 'No applications yet. On a job page, press "Mark as applied" after you submit, and it will show up here.', 'muted')];
  }
  const nodes = [recentBlock(apps, handlers)];
  if (apps.length > RECENT_LIMIT) nodes.push(el('p', `Showing the latest ${RECENT_LIMIT} of ${apps.length}.`, 'muted'));
  return nodes;
}

const APPLIED_PAGE_LIMIT = 10;
const APPLIED_FILTERS = [
  ['all', 'All'],
  ['applied', 'Applied'],
  ['interview', 'Interview'],
  ['offer', 'Offer'],
  ['rejected', 'Rejected'],
];

/**
 * Applied Jobs list for the Memory tab: searchable, status-filterable, with clickable job URLs.
 */
export function appliedJobsNodes(
  apps,
  handlers,
  { query = '', statusFilter = 'all', showAll = false, onQuery, onStatusFilter, onToggleShowAll } = {},
) {
  if (!apps.length) {
    const empty = el('div', '', 'empty-state');
    empty.append(
      el('strong', 'No applied jobs saved yet'),
      el(
        'p',
        'Naukri.com applications are saved automatically once applied. On other sites, press "Mark as applied" in the Apply tab.',
        'muted',
      ),
    );
    return [empty];
  }

  const controls = el('div', '', 'applied-controls');
  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'input';
  search.placeholder = 'Search title, company, or URL...';
  search.value = query;
  search.setAttribute('aria-label', 'Search applied jobs');
  if (onQuery) {
    search.addEventListener('input', () => onQuery(search.value));
  }
  controls.append(search);

  const filterBar = el('div', '', 'chips');
  for (const [key, label] of APPLIED_FILTERS) {
    const chip = button(label, () => onStatusFilter?.(key), statusFilter === key ? 'chip active' : 'chip');
    chip.setAttribute('aria-pressed', String(statusFilter === key));
    filterBar.append(chip);
  }
  controls.append(filterBar);

  const q = query.trim().toLowerCase();
  const filtered = apps.filter((app) => {
    if (statusFilter !== 'all' && app.status !== statusFilter) return false;
    if (!q) return true;
    const hay = `${app.title || ''} ${app.company || ''} ${app.url || ''}`.toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    return [controls, el('p', 'No matching applied jobs.', 'muted')];
  }

  const visible = showAll ? filtered : filtered.slice(0, APPLIED_PAGE_LIMIT);
  const list = el('ul', '', 'app-list');
  for (const app of visible) {
    const row = el('li', '', 'app-row');
    const head = el('div', '', 'app-head');
    const host = appHost(app.url);
    const meta = [app.company, formatDate(app.appliedAt), app.score === null ? null : `Match ${app.score}`, host]
      .filter(Boolean)
      .join(' · ');
    const title = appTitleNode(app);
    if (meta) title.append(el('p', meta, 'muted'));
    const remove = button('Remove', () => handlers.remove(app.id), 'link danger');
    remove.setAttribute('aria-label', `Remove ${app.title} from your applications`);
    head.append(title, remove);
    row.append(head, statusSelect(app, handlers.setStatus));
    list.append(row);
  }

  const nodes = [controls, list];
  if (!showAll && filtered.length > APPLIED_PAGE_LIMIT && onToggleShowAll) {
    nodes.push(button(`Show all (${filtered.length})`, () => onToggleShowAll(true), 'link'));
  }
  return nodes;
}

/**
 * Selection rate card. Rates use only applications that have a result, and pending ones are counted separately.
 * @param {object} stats From selectionRate.
 * @param {object[]} apps Newest first.
 */
export function resultsNodes(stats, apps) {
  if (!apps.length) {
    return [el('p', 'No applications tracked yet. On a job page, press "Mark as applied" after you submit. Your selection rate will show up here.', 'muted')];
  }
  const hero = el('div', '', 'rate-block');
  hero.append(
    el('span', stats.rate === null ? '–' : `${stats.rate}%`, 'rate-number'),
    el('span', stats.rate === null ? 'No applications with a result yet' : 'selection rate', 'muted'),
  );
  const nodes = [
    hero,
    el('p', `${stats.selected} of ${stats.decided} applications with a result got an interview or offer. ${stats.pending} still waiting for a reply.`),
  ];
  if (stats.decided < MIN_SAMPLE) {
    nodes.push(el('p', `The rate becomes useful after about ${MIN_SAMPLE} applications with a result.`, 'muted'));
  }
  nodes.push(bandBlock(stats.bands));
  return nodes;
}

/**
 * Review list for learned answers. Unconfirmed answers come first, since they are never auto-filled until reviewed.
 * @param {object[]} list
 * @param {{confirm: (id: string) => void, edit: (id: string, value: string) => void, remove: (id: string) => void}} handlers
 * @param {{filter?: 'all' | 'pending' | 'confirmed', onFilter?: (next: string) => void}} [opts]
 */
export function learnedNodes(list, handlers, { filter = 'all', onFilter } = {}) {
  if (!list.length) {
    const empty = el('div', '', 'empty-state');
    empty.append(
      el('strong', 'No saved form answers yet'),
      el('p', 'Type into any blank application field and JobMeDaddy will capture it here for one-click reuse. Sensitive fields are never stored.', 'muted'),
    );
    return [empty];
  }
  const pending = list.filter((entry) => !entry.confirmed).length;
  const confirmed = list.length - pending;

  const summary = el('div', '', 'memory-summary');
  const statusText = el('p', `${pending} pending review · ${confirmed} confirmed`, 'muted');
  statusText.setAttribute('role', 'status');
  statusText.setAttribute('aria-atomic', 'true');
  summary.append(statusText);

  if (onFilter) {
    const pills = el('div', '', 'memory-filters');
    for (const [key, label] of [['all', `All (${list.length})`], ['pending', `Pending (${pending})`], ['confirmed', `Confirmed (${confirmed})`]]) {
      const btn = button(label, () => onFilter(key), filter === key ? 'small confirm' : 'small');
      btn.setAttribute('aria-pressed', String(filter === key));
      pills.append(btn);
    }
    summary.append(pills);
  }

  const filtered = list.filter((entry) => {
    if (filter === 'pending') return !entry.confirmed;
    if (filter === 'confirmed') return entry.confirmed;
    return true;
  });

  if (!filtered.length) {
    const empty = el('div', '', 'empty-state');
    empty.append(el('p', `No ${filter} fields right now.`, 'muted'));
    return [summary, empty];
  }

  const sorted = [...filtered].sort((a, b) => Number(a.confirmed) - Number(b.confirmed) || b.updatedAt - a.updatedAt);
  return [summary, ...sorted.map((entry) => learnedRow(entry, handlers))];
}

export function learnedRow(entry, handlers) {
  const row = el('div', '', 'learned-row memory-card');
  const head = el('div', '', 'memory-head');
  const label = el('div', entry.label || 'Unlabeled field', 'learned-label');
  const statusPill = el(
    'span',
    entry.confirmed ? 'Confirmed' : 'Needs review',
    entry.confirmed ? 'chip chip-match' : 'chip chip-transfer',
  );
  head.append(label, statusPill);

  const value = el('div', entry.value, 'learned-value');
  value.draggable = true;
  value.title = 'Drag this answer onto a form field';
  value.addEventListener('dragstart', (event) => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(LEARNED_DRAG_TYPE, entry.value);
    event.dataTransfer.setData('text/plain', entry.value);
  });
  const metaParts = [
    entry.site ? `from ${entry.site}` : null,
    `used ${entry.usageCount || 0}x`,
    `seen ${entry.seenCount || 1}x`,
  ].filter(Boolean);
  const meta = el('p', metaParts.join(' · '), 'learned-meta');

  const textarea = el('textarea');
  textarea.value = entry.value;
  textarea.rows = 3;
  textarea.setAttribute('aria-label', `New answer for ${entry.label || 'this field'}`);
  const editor = el('div', '', 'learned-editor');
  const actions = el('div', '', 'learned-actions');
  editor.hidden = true;

  function showEditor(show) {
    value.hidden = show;
    actions.hidden = show;
    editor.hidden = !show;
    if (show) textarea.focus();
  }

  editor.append(
    textarea,
    button('Save', () => handlers.edit(entry.id, textarea.value), 'small confirm'),
    button('Cancel', () => showEditor(false), 'small'),
  );
  if (!entry.confirmed) actions.append(button('Confirm', () => handlers.confirm(entry.id), 'small confirm'));
  actions.append(
    button('Edit', () => showEditor(true), 'small'),
    button('Delete', () => handlers.remove(entry.id), 'link danger'),
  );

  row.append(head, value, editor, meta, actions);
  return row;
}
