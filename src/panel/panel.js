import { scoreMatch } from '../core/matching.js';
import { isFilterActive, DEFAULT_LISTING_FILTER } from '../core/listing-filter.js';
import { addSkills, splitSkillGaps } from '../core/skill-gap.js';
import { bandHistory, selectionRate } from '../core/selection.js';
import { buildCustomLinkedInQuery, buildLinkedInContentSearchUrl } from '../core/gemini.js';
import { AUTOFILL_PROGRESS_SOURCE, mergeScreenPass } from '../core/autofill-report.js';
import { buildReviewTargets } from '../core/screen-autofill.js';
import { focusLabelInFrames, jumpToLabel } from '../content/field-highlight.js';
import { buildGmailComposeUrl, buildOutreachDraft, buildWhatsAppUrl, hasSentOutreachForRole } from '../core/outreach.js';
import { isNaukriHost, NAUKRI_EXPERIENCE_YEARS, naukriExperienceFromUrl, naukriJobAgeFromUrl, naukriUrlWithExperience, naukriUrlWithJobAge } from '../core/naukri.js';
import { getActiveAiConfig, getListingFilter, getProfile, getResumeFile, saveListingFilter, saveProfile } from '../shared/storage.js';
import { confirmLearned, deleteLearned, editLearned, getLearnedFields } from '../shared/learned-store.js';
import { deleteApplication, getApplications, recordApplied, updateApplicationStatus } from '../shared/applications-store.js';
import { appliedJobsNodes, el, jobNodes, learnedNodes, listingNodes, recentNodes, reportNodes, resultsNodes, scoreNodes, skillGapNodes, trackerNodes } from './render.js';
import { PANEL_CSS, PANEL_HTML } from './panel-template.js';

const HOST_TAG = 'jobmedaddy-panel';
const OPEN_CLASS = 'jmd-open';
const MIN_JOB_TEXT = 200;
const AUTOFILL_LABEL = 'Autofill this application';
const AUTOFILL_INTRO_MS = 1800;
const BULK_EMAIL_BATCH_SIZE = 50;
// Inline styles win over the host page's stylesheets, so the 0px host can't be restyled by the page.
const HOST_STYLE = [
  'all: initial',
  'position: fixed',
  'top: 0',
  'right: 0',
  'width: 0',
  'height: 100vh',
  'z-index: 2147483647',
  'display: block',
].join(';');

async function send(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response) throw new Error('No response from the extension background.');
  if (response.error) throw new Error(response.error);
  return response;
}

/** Mounts the side panel in a shadow root. Returns controls for opening, closing, and toggling it. */
export function createPanel() {
  document.querySelector(HOST_TAG)?.remove();

  const host = document.createElement(HOST_TAG);
  host.style.cssText = HOST_STYLE;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${PANEL_CSS}</style>${PANEL_HTML}`;
  document.documentElement.append(host);

  const $ = (id) => root.getElementById(id);
  const tab = root.querySelector('.tab');
  $('naukri-experience').innerHTML = '<option value="">Any experience</option>'
    + NAUKRI_EXPERIENCE_YEARS.map((years) => `<option value="${years}">${years} ${years === '1' ? 'year' : 'years'}</option>`).join('');
  let isOpen = false;
  let selectedTab = null;
  let ranked = { href: '', listing: null, sorted: false };
  // The search-results filter, kept in chrome.storage.local so it applies on the next results page too.
  let listingFilter = { ...DEFAULT_LISTING_FILTER };
  // The job and score for the page currently shown. The tracker buttons act on these.
  let current = { job: null, result: null };

  function setError(message) {
    $('error').textContent = message;
    $('error').hidden = !message;
  }

  function setStatus(message) {
    $('status-text').textContent = message;
    $('status').hidden = !message;
  }

  // Clicking a needs-review row goes back to its wizard page if needed, then focuses the field. Fields inside iframes are reached by message.
  async function focusField(label, page = 1) {
    const found = await jumpToLabel(label, page);
    if (!found) focusLabelInFrames(label);
  }

  function renderApplicationTodo(todo = [], busy = false) {
    applicationTodo = Array.isArray(todo) ? todo : [];
    $('fill-report').replaceChildren(...reportNodes({ todo, busy }, { onFocus: focusField }));
    $('fill-report').hidden = applicationTodo.length === 0;
    if (autofillRunning) recordTickerTransitions(applicationTodo);
    renderFillRing(applicationTodo);
    updateApplyCard();
  }

  // Live progress ring: one segment per field on the active page, colored by status.
  const RING_COLORS = {
    pending: '#E2E8F0',
    filling: '#2563eb',
    success: '#14B8A6',
    needs_review: '#f97316',
    failed: '#dc2626',
    skipped: '#94a3b8',
  };
  const TICKER_TEXT = {
    filling: (label) => `Filling "${label}"…`,
    success: (label) => `Filled "${label}" ✓`,
    needs_review: (label) => `"${label}" needs your review`,
    failed: (label) => `Could not fill "${label}"`,
    skipped: (label) => `Skipped "${label}" on purpose`,
  };
  const tickerLines = [];
  const lastStatuses = new Map();

  function recordTickerTransitions(todo) {
    for (const item of todo) {
      const previous = lastStatuses.get(item.label);
      lastStatuses.set(item.label, item.status);
      if (previous === item.status || !TICKER_TEXT[item.status]) continue;
      tickerLines.push(TICKER_TEXT[item.status](item.label));
      if (tickerLines.length > 4) tickerLines.shift();
    }
    const ticker = $('fill-ticker');
    ticker.hidden = tickerLines.length === 0;
    ticker.replaceChildren(...tickerLines.map((line) => el('li', line)));
  }

  function renderFillRing(todo = []) {
    const ring = $('fill-ring');
    ring.hidden = todo.length === 0;
    if (!todo.length) {
      ring.replaceChildren();
      return;
    }
    const pageOf = (item) => Number(item.page) || 1;
    let current = 1;
    const filling = todo.find((item) => item.status === 'filling');
    if (filling) {
      current = pageOf(filling);
    } else {
      const touched = todo.filter((item) => item.status !== 'pending');
      if (touched.length) current = Math.max(...touched.map(pageOf));
    }
    const items = todo.filter((item) => pageOf(item) === current);
    const done = items.filter((item) => item.status !== 'pending' && item.status !== 'filling').length;

    // A full 360° ring. Each field gets an equal arc; a small gap separates arcs when there are several.
    const size = 168;
    const stroke = 12;
    const radius = (size - stroke) / 2 - 2;
    const circumference = 2 * Math.PI * radius;
    const segment = circumference / items.length;
    const gap = items.length > 1 ? 4 : 0;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('class', 'fill-ring-svg');
    svg.setAttribute('aria-hidden', 'true');
    items.forEach((item, index) => {
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', String(size / 2));
      circle.setAttribute('cy', String(size / 2));
      circle.setAttribute('r', String(radius));
      circle.setAttribute('class', `fill-ring-seg${item.status === 'filling' ? ' filling' : ''}`);
      circle.setAttribute('stroke', RING_COLORS[item.status] || RING_COLORS.pending);
      circle.setAttribute('stroke-dasharray', `${Math.max(segment - gap, 1)} ${circumference}`);
      circle.setAttribute('stroke-dashoffset', String(-index * segment));
      circle.setAttribute('transform', `rotate(-90 ${size / 2} ${size / 2})`);
      svg.appendChild(circle);
    });

    const center = el('div', '', 'fill-ring-center');
    // The number of wizard pages is unknown up front, so the center shows only the current step's progress.
    center.append(
      el('span', `${done} / ${items.length}`, 'fill-ring-page'),
      el('span', 'fields on this step', 'fill-ring-count'),
    );
    const wrap = el('div', '', 'fill-ring-wrap');
    wrap.append(svg, center);
    ring.replaceChildren(wrap);
  }

  // Frames post their checklist while autofill runs. Each row takes the new status as soon as its field is filled.
  let autofillRunning = false;
  function mergeLiveTodo(items) {
    const next = [...applicationTodo];
    for (const item of items) {
      const index = next.findIndex((entry) => entry.label === item.label);
      if (index >= 0) next[index] = { ...next[index], status: item.status, reason: item.reason, page: item.page || next[index].page };
      else next.push(item);
    }
    renderApplicationTodo(next, true);
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!autofillRunning || data?.source !== AUTOFILL_PROGRESS_SOURCE || !Array.isArray(data.todo)) return;
    mergeLiveTodo(data.todo);
  });


  // The score also shows on the tab, so it stays visible while the panel is tucked away.
  function setTabScore(score) {
    $('tab-label').textContent = score === null ? 'JobMeDaddy' : `JobMeDaddy · ${score}`;
  }

  function setOpen(open) {
    isOpen = open;
    host.classList.toggle(OPEN_CLASS, open);
    tab.setAttribute('aria-expanded', String(open));
  }

  // The Apply card only shows when it has a tracker or a fill report to show.
  let applicationTodo = [];
  function updateApplyCard() {
    $('apply-card').hidden = false;
  }

  let learnedFilter = 'all';

  async function renderLearned() {
    const list = await getLearnedFields();
    const pending = list.filter((entry) => !entry.confirmed).length;
    $('learned-badge').textContent = pending ? String(pending) : '';
    $('learned-badge').hidden = !pending;
    $('learned').replaceChildren(
      ...learnedNodes(
        list,
        {
          confirm: (id) => runLearnedAction(() => confirmLearned(id)),
          edit: (id, value) => runLearnedAction(() => editLearned(id, value)),
          remove: (id) => runLearnedAction(() => deleteLearned(id)),
        },
        {
          filter: learnedFilter,
          onFilter: (next) => {
            learnedFilter = next;
            renderLearned().catch((e) => setError(e.message));
          },
        },
      ),
    );
  }

  // On failure the list is not re-rendered, so an open edit row keeps the user's text.
  async function runLearnedAction(action) {
    setError('');
    try {
      await action();
      await renderLearned();
    } catch (error) {
      setError(error.message);
    }
  }

  let appliedQuery = '';
  let appliedStatusFilter = 'all';
  let appliedShowAll = false;

  // Shows the selection-rate card, the tracker for the job on this page, and the Applied Jobs list in Memory.
  async function renderTracking() {
    const apps = await getApplications();
    const { job, result } = current;
    const tracked = job ? apps.find((app) => app.url === job.url) || null : null;
    const others = apps.filter((app) => app !== tracked);
    const history = bandHistory(result ? result.score : null, others);
    $('tracker').replaceChildren(...trackerNodes({ job, result, tracked, history }, trackerHandlers));
    $('tracker').hidden = !job;
    updateApplyCard();
    $('results').replaceChildren(...resultsNodes(selectionRate(apps), apps));
    $('recent-apps').replaceChildren(...recentNodes(apps, trackerHandlers));

    const countEl = $('applied-jobs-count');
    countEl.textContent = String(apps.length);
    countEl.hidden = apps.length === 0;
    $('applied-jobs').replaceChildren(
      ...appliedJobsNodes(apps, trackerHandlers, {
        query: appliedQuery,
        statusFilter: appliedStatusFilter,
        showAll: appliedShowAll,
        onQuery: (next) => {
          appliedQuery = next;
          renderTracking().catch((e) => setError(e.message));
        },
        onStatusFilter: (next) => {
          appliedStatusFilter = next;
          appliedShowAll = false;
          renderTracking().catch((e) => setError(e.message));
        },
        onToggleShowAll: (next) => {
          appliedShowAll = next;
          renderTracking().catch((e) => setError(e.message));
        },
      }),
    );
  }

  async function runTrackerAction(action) {
    setError('');
    try {
      await action();
      await renderTracking();
    } catch (error) {
      setError(error.message);
    }
  }

  const trackerHandlers = {
    markApplied: () => {
      const { job, result } = current;
      if (!job) return;
      return runTrackerAction(() => recordApplied(job, { score: result ? result.score : null, label: result ? result.label : null }));
    },
    setStatus: (id, status) => runTrackerAction(() => updateApplicationStatus(id, status)),
    remove: (id) => runTrackerAction(() => deleteApplication(id)),
  };

  async function refresh() {
    setError('');
    setStatus('Scanning this page...');
    try {
      const profile = await getProfile();
      $('resume-status').textContent = profile
        ? `Resume: ${profile.contact?.fullName || 'parsed'} (${Array.isArray(profile.skills) ? profile.skills.length : 0} skills)`
        : 'No resume yet. Click Re-upload resume to add one.';
      $('resume-status').className = profile ? 'status ok' : 'status warn';
      const aiConfig = await getActiveAiConfig();
      const providerName = aiConfig.provider === 'openrouter' ? 'OpenRouter AI' : 'Gemini AI';
      $('ai-settings-status').textContent = aiConfig.apiKey
        ? `${providerName}: configured`
        : `${providerName}: not configured`;
      $('configure-ai').textContent = aiConfig.apiKey ? 'Change API key' : 'Set API key';
      $('autofill').disabled = !profile;
      $('autofill-hint').hidden = !!profile;
      $('rank').disabled = !profile;
      listingFilter = await getListingFilter();
      syncFilterControls(listingFilter);

      const { job } = await send({ type: 'SCAN' });
      const isListing = job?.kind === 'listing';
      const hasJob =
        !!job &&
        job.kind === 'job' &&
        String(job.pageText || job.description || '').length >= MIN_JOB_TEXT;
      const isLinkedInContent = /(^|\.)linkedin\.com$/i.test(location.hostname) && /^\/search\/results\/content/i.test(location.pathname);

      if (profile && !$('outreach-keywords').value.trim()) {
        const experience = Array.isArray(profile.experience) ? profile.experience : [];
        const skills = Array.isArray(profile.skills) ? profile.skills : [];
        const defaultRole = experience[0]?.title?.trim() || skills.slice(0, 2).join(' ');
        if (defaultRole) $('outreach-keywords').value = defaultRole;
      }

      if (!selectedTab) {
        if (!hasJob && !isListing) {
          setActiveTab('outreach', false);
        } else if (isLinkedInContent) {
          setActiveTab('outreach', false);
        } else {
          setActiveTab('match', false);
        }
      }
      const contextCard = $('job').closest('.card');
      if (contextCard) contextCard.hidden = !hasJob && !isListing;
      $('page-type').textContent = hasJob ? 'Job posting' : isListing ? 'Job search results' : '';
      $('page-type').hidden = !hasJob && !isListing;
      $('job').replaceChildren(...(hasJob
        ? jobNodes(job)
        : isListing
          ? [el('p', 'Match badges are shown directly on each job card. Use Sort & Ultra Filters below to narrow results.', 'muted')]
          : []));
      $('job').hidden = !hasJob && !isListing;

      const result = hasJob && profile ? scoreMatch(profile, job) : null;
      current = { job: hasJob ? job : null, result };
      const score = $('score');
      // Transferable skills are unlisted too, so a skill the resume describes can be added even when the matcher counted it as transferable.
      const gap = result ? splitSkillGaps(profile, [...result.breakdown.skills.missing, ...result.breakdown.skills.transferable]) : { addable: [], gaps: [] };
      const gapNodes = result ? skillGapNodes(gap, { addSkills: () => onAddSkills(gap.addable) }) : [];
      score.replaceChildren(...(result ? [...scoreNodes(result), ...gapNodes] : []));
      score.hidden = score.childNodes.length === 0;
      setTabScore(result ? result.score : null);
      await renderTracking();

      try {
        if (!isListing) {
          const todoResult = await send({ type: 'AUTOFILL_TODO' });
          renderApplicationTodo(todoResult.todo || []);
        } else {
          renderApplicationTodo([]);
        }
      } catch {
        renderApplicationTodo([]);
      }

      // The sort applies to the page it was run on. A new URL starts again from the page order.
      $('listings-card').hidden = !isListing;
      // Naukri freshness filter: shown on any Naukri page that is not a single job posting.
      $('naukri-card').hidden = !(isNaukriHost(location.hostname) && !hasJob);
      $('naukri-job-age').value = naukriJobAgeFromUrl(location.href);
      $('naukri-experience').value = naukriExperienceFromUrl(location.href);
      if (!isListing || ranked.href !== location.href) {
        resetListings();
        if (isListing && isFilterActive(listingFilter)) await runListings(false);
      }

      await renderLearned();
    } catch (error) {
      setError(error.message);
    } finally {
      setStatus('');
    }
  }

  function resetListings() {
    ranked = { href: '', listing: null, sorted: false };
    $('listings').hidden = true;
    $('listings').replaceChildren();
    updateRankLabel();
  }

  function updateRankLabel() {
    $('rank').textContent = ranked.sorted ? 'Show original order' : 'Sort by match';
  }

  function renderListings() {
    if (!ranked.listing) {
      resetListings();
      return;
    }
    const listings = Array.isArray(ranked.listing.listings) ? ranked.listing.listings : [];
    if (listings.length === 0) {
      resetListings();
      return;
    }
    const total = listings.length;
    const visible = total - (ranked.listing.hidden || 0);
    const summary = el(
      'p',
      `Showing ${visible} of ${total} jobs on this page${ranked.sorted ? ' (sorted by match)' : ''}.`,
      'muted',
    );
    summary.style.margin = '8px 0 0';
    $('listings').replaceChildren(summary);
    $('listings').hidden = false;
    updateRankLabel();
  }

  // Runs the sort and the filter on this results page. With no sort and no filter it puts the page order back.
  async function runListings(sort) {
    const button = $('rank');
    button.disabled = true;
    button.textContent = sort ? 'Ranking...' : 'Updating...';
    setError('');
    try {
      const { listing } = await send({ type: 'RANK_LISTINGS', sort, filter: listingFilter });
      ranked = listing ? { href: location.href, listing, sorted: sort } : { href: '', listing: null, sorted: false };
      renderListings();
    } catch (error) {
      setError(error.message);
    } finally {
      updateRankLabel();
      button.disabled = false;
    }
  }

  function syncFilterControls(filter) {
    $('filter-min').value = String(filter.minScore || 0);
    $('filter-mode').value = filter.workMode || 'all';
    $('filter-missing').value =
      filter.maxMissingSkills === null || filter.maxMissingSkills === undefined ? '' : String(filter.maxMissingSkills);
    $('filter-include').value = filter.includeKeywords || '';
    $('filter-exclude').value = filter.excludeKeywords || '';
    $('filter-salary').checked = Boolean(filter.salaryOnly);
    $('filter-applied').checked = Boolean(filter.hideApplied);
  }

  async function onFilterChange() {
    const missingRaw = $('filter-missing').value;
    listingFilter = {
      minScore: Number($('filter-min').value) || 0,
      hideApplied: $('filter-applied').checked,
      workMode: $('filter-mode').value || 'all',
      salaryOnly: $('filter-salary').checked,
      maxMissingSkills: missingRaw === '' ? null : Number(missingRaw),
      includeKeywords: $('filter-include').value.trim(),
      excludeKeywords: $('filter-exclude').value.trim(),
    };
    setError('');
    try {
      await saveListingFilter(listingFilter);
    } catch (error) {
      setError(error.message);
      return;
    }
    if (!$('listings-card').hidden) await runListings(ranked.sorted);
  }

  async function onFilterReset() {
    listingFilter = { ...DEFAULT_LISTING_FILTER };
    syncFilterControls(listingFilter);
    await saveListingFilter(listingFilter).catch(() => {});
    if (!$('listings-card').hidden) await runListings(ranked.sorted);
  }

  // Adds the skills the resume already describes. The profile is re-read first so nothing saved elsewhere is lost.
  async function onAddSkills(names) {
    setError('');
    try {
      const profile = await getProfile();
      if (!profile) throw new Error('Upload your resume in Options first.');
      await saveProfile(addSkills(profile, names));
      await refresh();
    } catch (error) {
      setError(error.message);
    }
  }

  // A short AI intro on each Autofill click. It is timed, not tied to filling, so the page is blurred for about 2 seconds at most.
  let introTimer = null;
  function playAutofillIntro() {
    const intro = $('autofill-intro');
    intro.classList.add('show');
    clearTimeout(introTimer);
    introTimer = setTimeout(() => intro.classList.remove('show'), AUTOFILL_INTRO_MS);
  }

  async function onAutofill() {
    const button = $('autofill');
    button.disabled = true;
    button.textContent = 'Scanning...';
    playAutofillIntro();
    setStatus('Scanning application and identifying fields...');
    const busyTodo = applicationTodo.map((item) => {
      const keepStatus = item.status === 'success' || item.status === 'skipped';
      return {
        ...item,
        status: keepStatus ? item.status : 'pending',
        reason: keepStatus ? item.reason : '',
      };
    });
    // Jump to Apply so the progress ring is visible while fields fill.
    setActiveTab('apply');
    tickerLines.length = 0;
    lastStatuses.clear();
    busyTodo.forEach((item) => lastStatuses.set(item.label, item.status));
    renderApplicationTodo(busyTodo, true);
    setError('');
    autofillRunning = true;
    try {
      button.textContent = 'Filling & verifying...';
      const { report: domReport } = await send({ type: 'AUTOFILL' });
      let report = domReport;
      // The AI screen pass runs only when fields need review and an API key is set. It gets that list, so it decides those fields from the screenshot.
      const reviewTargets = buildReviewTargets(domReport);
      const aiConfig = await getActiveAiConfig();
      if (reviewTargets.length && aiConfig.apiKey) {
        button.textContent = 'AI is reading the screen...';
        setStatus(`AI is looking at ${reviewTargets.length} field(s) that need review and choosing answers from your profile.`);
        try {
          const { report: screenReport } = await send({ type: 'SCREEN_AUTOFILL', targets: reviewTargets });
          report = mergeScreenPass(domReport, screenReport);
        } catch (error) {
          setError(`Some fields are still open. The AI screen pass did not finish: ${error.message}`);
        }
      }
      setStatus(
        report.aiUsed
          ? `Verification complete. AI helped with ${report.aiCount || 1} unresolved field(s).`
          : 'Verification complete.',
      );
      $('fill-report').replaceChildren(...reportNodes(report, { onFocus: focusField }));
      $('fill-report').hidden = false;
      recordTickerTransitions(report.todo || []);
      renderFillRing(report.todo || []);
      updateApplyCard();
      setActiveTab('apply');
      $('fill-report').scrollIntoView({ block: 'start', behavior: 'smooth' });
      await renderLearned();
    } catch (error) {
      setError(error.message);
    } finally {
      autofillRunning = false;
      button.textContent = AUTOFILL_LABEL;
      button.disabled = false;
      setStatus('');
    }
  }

  let lastPageContacts = [];

  function renderQueryChips(queries = []) {
    const box = $('linkedin-queries');
    box.replaceChildren(
      ...queries.map((q) => {
        const item = document.createElement('li');
        const chipBtn = document.createElement('button');
        chipBtn.type = 'button';
        chipBtn.className = 'small';
        chipBtn.textContent = q;
        chipBtn.addEventListener('click', () => {
          send({ type: 'OPEN_TAB', url: buildLinkedInContentSearchUrl(q) }).catch((e) => setError(e.message));
        });
        item.append(chipBtn);
        return item;
      }),
    );
    box.hidden = queries.length === 0;
  }

  async function renderOutreachData(scrollLoad = false) {
    try {
      const { logs = [], marketFilters = null } = await send({ type: 'GET_OUTREACH_DATA' });
      if (marketFilters) {
        $('market-filter-summary').textContent =
          `CV target: ${marketFilters.roleTitle} · ${marketFilters.experienceLevel} · ${marketFilters.workMode}`;
        $('market-filter-summary').hidden = false;
        renderQueryChips(marketFilters.queries || []);
      }

      const profile = await getProfile();
      const contacts = scrollLoad && globalThis.__jobMeDaddy?.scrollScanContacts
        ? await globalThis.__jobMeDaddy.scrollScanContacts(profile)
        : globalThis.__jobMeDaddy?.getPageContacts
          ? globalThis.__jobMeDaddy.getPageContacts(profile)
          : [];
      lastPageContacts = contacts;
      const contactsBox = $('page-contacts');
      const bulkBar = $('bulk-outreach-bar');
      if (contacts.length === 0) {
        bulkBar.hidden = true;
        contactsBox.replaceChildren(
          el('p', 'No public emails or WhatsApp numbers found yet. Open a LinkedIn hiring-posts search and click "Load & Scan Page".', 'muted'),
        );
      } else {
        const emailCount = contacts.filter((c) => c.emails?.length > 0).length;
        const phoneCount = contacts.filter((c) => c.phones?.length > 0).length;
        $('bulk-send-email').textContent = `Bulk Email (${emailCount})`;
        $('bulk-send-email').disabled = emailCount === 0;
        $('bulk-send-whatsapp').textContent = `Bulk WhatsApp (${phoneCount})`;
        $('bulk-send-whatsapp').disabled = phoneCount === 0;
        bulkBar.hidden = false;

        const cList = document.createElement('ul');
        cList.className = 'app-list';
        for (const item of contacts) {
          const row = document.createElement('li');
          row.className = 'contact-card';
          const head = document.createElement('div');
          head.className = 'contact-head';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.checked = true;
          check.dataset.contactSelect = 'true';
          check.setAttribute('aria-label', `Select ${item.author}`);
          item._selected = true;
          check.addEventListener('change', () => {
            item._selected = check.checked;
            const selEmails = contacts.filter((c) => c._selected && c.emails?.length > 0).length;
            const selPhones = contacts.filter((c) => c._selected && c.phones?.length > 0).length;
            $('bulk-send-email').textContent = `Bulk Email (${selEmails})`;
            $('bulk-send-email').disabled = selEmails === 0;
            $('bulk-send-whatsapp').textContent = `Bulk WhatsApp (${selPhones})`;
            $('bulk-send-whatsapp').disabled = selPhones === 0;
          });
          const name = el('div', item.author || 'Unknown contact', 'contact-name');
          name.append(el('p', item.roleTitle || 'Hiring post', 'contact-role'));
          head.append(check, name);
          if (item.matchScore != null) head.append(el('span', `${item.matchScore}% match`, 'match-badge'));
          row.append(head);

          const actions = document.createElement('div');
          actions.className = 'contact-actions';
          const draft = buildOutreachDraft({ profile });

          for (const email of item.emails) {
            const alreadySent = hasSentOutreachForRole(logs, { recipient: email, roleTitle: item.roleTitle, channel: 'email' });
            const btn = el('button', alreadySent ? `Already Sent (${email})` : `Send Email (${email})`, 'small confirm');
            btn.type = 'button';
            if (alreadySent) {
              btn.disabled = true;
              btn.title = 'Mail already sent for this job role';
            }
            btn.addEventListener('click', async () => {
              btn.disabled = true;
              btn.textContent = 'Preparing...';
              try {
                const finalDraft = buildOutreachDraft({
                  profile,
                  keywords: $('outreach-keywords').value,
                  hasResume: Boolean(await getResumeFile()),
                });
                await send({
                  type: 'OPEN_GMAIL_COMPOSE',
                  to: email,
                  subject: finalDraft.subject,
                  body: finalDraft.body,
                }).catch(() => {
                  window.open(buildGmailComposeUrl({ to: email, ...buildOutreachDraft({ profile, keywords: $('outreach-keywords').value }) }), '_blank', 'noopener');
                });
                await send({
                  type: 'RECORD_OUTREACH',
                  entry: {
                    channel: 'email',
                    recipient: email,
                    recipientName: item.author,
                    roleTitle: item.roleTitle,
                    postUrl: item.url,
                    subject: finalDraft.subject,
                    messageBody: finalDraft.body,
                    matchScore: item.matchScore,
                    status: 'sent',
                  },
                }).catch(() => {});
                btn.textContent = 'Opened & Logged';
              } catch (err) {
                setError(err.message);
                btn.textContent = `Send Email (${email})`;
              } finally {
                btn.disabled = false;
              }
            });
            actions.append(btn);
          }

          for (const phone of item.phones) {
            const waBtn = el('button', `WhatsApp (${phone.display})`, 'small');
            waBtn.type = 'button';
            waBtn.addEventListener('click', async () => {
              window.open(buildWhatsAppUrl({ phoneDigits: phone.digits, text: draft.body }), '_blank', 'noopener');
              await send({
                type: 'RECORD_OUTREACH',
                entry: {
                  channel: 'whatsapp',
                  recipient: phone.display,
                  recipientName: item.author,
                  roleTitle: item.roleTitle,
                  postUrl: item.url,
                  subject: '',
                  messageBody: draft.body,
                  matchScore: item.matchScore,
                  status: 'sent',
                },
              }).catch(() => {});
              waBtn.textContent = 'Logged';
            });
            actions.append(waBtn);
          }

          row.append(actions);
          cList.append(row);
        }
        contactsBox.replaceChildren(el('p', `${contacts.length} contact post(s) found on this page.`, 'count-line'), cList);
      }
      const container = $('outreach-logs');
      if (logs.length === 0) {
        container.replaceChildren(el('p', 'No outreach messages sent yet.', 'muted'));
        return;
      }
      const list = document.createElement('ul');
      list.className = 'app-list';
      for (const log of logs.slice(0, 15)) {
        const row = document.createElement('li');
        row.className = 'app-row';
        const head = document.createElement('div');
        head.className = 'app-head';
        const title = el('div', `${log.channel.toUpperCase()} → ${log.recipient}`, 'app-title');
        const sub = el('p', `${log.roleTitle || 'Hiring Post'}${log.matchScore != null ? ` · ${log.matchScore}% match` : ''}`, 'muted');
        title.append(sub);
        const time = el('span', new Date(log.sentAt).toLocaleDateString(), 'muted');
        head.append(title, time);
        row.append(head);
        list.append(row);
      }
      container.replaceChildren(list);
    } catch {
      // Ignore if background is unavailable.
    }
  }

  async function open() {
    setOpen(true);
    await Promise.all([refresh(), renderOutreachData()]);
  }

  function close() {
    setOpen(false);
  }

  const tabButtons = [...root.querySelectorAll('[role="tab"]')];
  function setActiveTab(name, remember = true) {
    if (remember) selectedTab = name;
    for (const btn of tabButtons) {
      const selected = btn.dataset.tab === name;
      btn.setAttribute('aria-selected', String(selected));
      const panelEl = $(btn.getAttribute('aria-controls'));
      if (panelEl) panelEl.hidden = !selected;
    }
  }

  for (const btn of tabButtons) {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  }
  root.querySelector('[role="tablist"]')?.addEventListener('keydown', (event) => {
    const idx = tabButtons.indexOf(root.activeElement);
    if (idx < 0) return;
    let next = -1;
    if (event.key === 'ArrowRight') next = (idx + 1) % tabButtons.length;
    else if (event.key === 'ArrowLeft') next = (idx - 1 + tabButtons.length) % tabButtons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabButtons.length - 1;
    if (next >= 0) {
      event.preventDefault();
      setActiveTab(tabButtons[next].dataset.tab);
      tabButtons[next].focus();
    }
  });

  tab.addEventListener('click', () => (isOpen ? close() : open()));
  $('close').addEventListener('click', close);
  // Listening on the shadow root means Escape only closes the panel when focus is inside it.
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      close();
      tab.focus();
    }
  });
  $('autofill').addEventListener('click', onAutofill);
  $('rank').addEventListener('click', () => runListings(!ranked.sorted));
  $('filter-min').addEventListener('change', onFilterChange);
  $('filter-mode').addEventListener('change', onFilterChange);
  $('filter-missing').addEventListener('change', onFilterChange);
  $('filter-include').addEventListener('change', onFilterChange);
  $('filter-exclude').addEventListener('change', onFilterChange);
  $('filter-salary').addEventListener('change', onFilterChange);
  $('filter-applied').addEventListener('change', onFilterChange);
  $('filter-reset').addEventListener('click', onFilterReset);
  // Naukri applies jobAge on the server, so picking a value reloads the results page with the new URL.
  $('naukri-job-age').addEventListener('change', (event) => {
    const next = naukriUrlWithJobAge(location.href, event.target.value);
    if (next !== location.href) location.assign(next);
  });
  $('naukri-experience').addEventListener('change', (event) => {
    const next = naukriUrlWithExperience(location.href, event.target.value);
    if (next !== location.href) location.assign(next);
  });
  $('reupload').addEventListener('click', () => {
    send({ type: 'OPEN_OPTIONS' }).catch((error) => setError(error.message));
  });
  $('configure-ai').addEventListener('click', () => {
    send({ type: 'OPEN_OPTIONS' }).catch((error) => setError(error.message));
  });
  $('search-linkedin-custom').addEventListener('click', () => {
    const keywords = $('outreach-keywords').value.trim();
    if (!keywords) {
      setError('Enter a job role or keywords first.');
      return;
    }
    const q = buildCustomLinkedInQuery({
      keywords,
      workMode: $('outreach-mode').value,
      contactType: $('outreach-contact-type').value,
    });
    send({ type: 'OPEN_TAB', url: buildLinkedInContentSearchUrl(q) }).catch((e) => setError(e.message));
  });
  $('refresh-contacts').addEventListener('click', async () => {
    const btn = $('refresh-contacts');
    btn.disabled = true;
    btn.textContent = 'Loading...';
    try {
      await renderOutreachData(true);
    } catch (e) {
      setError(e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Load & Scan Page';
    }
  });

  $('bulk-send-email').addEventListener('click', async () => {
    const targets = lastPageContacts.filter((c) => c._selected !== false && c.emails?.length > 0);
    if (!targets.length) return;
    const btn = $('bulk-send-email');
    const waBtn = $('bulk-send-whatsapp');
    const statusEl = $('bulk-outreach-status');
    btn.disabled = true;
    waBtn.disabled = true;
    statusEl.hidden = false;
    const profile = await getProfile();
    const draft = buildOutreachDraft({
      profile,
      keywords: $('outreach-keywords').value,
      hasResume: Boolean(await getResumeFile()),
    });


    // Recipients are added to the To field in batches, so only one compose tab opens at a time.
    const recipients = [];
    const seen = new Set();
    let skippedAlreadySent = 0;
    for (const item of targets) {
      for (const email of item.emails) {
        const key = email.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (hasSentOutreachForRole(logs, { recipient: email, roleTitle: item.roleTitle, channel: 'email' })) {
          skippedAlreadySent++;
          continue;
        }
        recipients.push({ email, item });
      }
    }
    if (!recipients.length) {
      statusEl.textContent = 'Mail already sent for this job role to all selected recipients.';
      btn.disabled = false;
      waBtn.disabled = false;
      return;
    }
    const batches = [];
    for (let i = 0; i < recipients.length; i += BULK_EMAIL_BATCH_SIZE) {
      batches.push(recipients.slice(i, i + BULK_EMAIL_BATCH_SIZE));
    }

    let sentCount = 0;
    try {
      for (let index = 0; index < batches.length; index++) {
        const batch = batches[index];
        statusEl.textContent = `Opening Gmail batch ${index + 1}/${batches.length} (${batch.length} recipients)...`;
        const opened = await send({
          type: 'OPEN_GMAIL_COMPOSE',
          to: batch.map((r) => r.email).join(','),
          subject: draft.subject,
          body: draft.body,
          waitForAttach: true,
        }).then(() => true, () => false);
        if (!opened) continue;
        for (const { email, item } of batch) {
          await send({
            type: 'RECORD_OUTREACH',
            entry: {
              channel: 'email',
              recipient: email,
              recipientName: item.author,
              roleTitle: item.roleTitle,
              postUrl: item.url,
              subject: draft.subject,
              messageBody: draft.body,
              matchScore: item.matchScore,
              status: 'sent',
            },
          }).catch(() => {});
          sentCount++;
        }
      }
      const skippedNote = skippedAlreadySent ? ` (Skipped ${skippedAlreadySent} already sent for this role.)` : '';
      statusEl.textContent = `Opened ${batches.length} Gmail compose tab(s) and logged ${sentCount} recipient(s).${skippedNote} Check each tab's resume before sending.`;
      await renderOutreachData(false);
    } catch (err) {
      setError(err.message);
    } finally {
      btn.disabled = false;
      waBtn.disabled = false;
    }
  });

  $('bulk-send-whatsapp').addEventListener('click', async () => {
    const targets = lastPageContacts.filter((c) => c._selected !== false && c.phones?.length > 0);
    if (!targets.length) return;
    const btn = $('bulk-send-whatsapp');
    const emailBtn = $('bulk-send-email');
    const statusEl = $('bulk-outreach-status');
    btn.disabled = true;
    emailBtn.disabled = true;
    statusEl.hidden = false;
    const profile = await getProfile();
    let sentCount = 0;

    try {
      for (const item of targets) {
        for (const phone of item.phones) {
          statusEl.textContent = `Opening WhatsApp ${sentCount + 1}/${targets.length} (${phone.display})...`;
          const draft = buildOutreachDraft({ profile });
          await send({
            type: 'OPEN_TAB',
            url: buildWhatsAppUrl({ phoneDigits: phone.digits, text: draft.body }),
          }).catch(() => {});
          await send({
            type: 'RECORD_OUTREACH',
            entry: {
              channel: 'whatsapp',
              recipient: phone.display,
              recipientName: item.author,
              roleTitle: item.roleTitle,
              postUrl: item.url,
              subject: '',
              messageBody: draft.body,
              matchScore: item.matchScore,
              status: 'sent',
            },
          }).catch(() => {});
          sentCount++;
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      statusEl.textContent = `Opened & logged ${sentCount} WhatsApp outreach tab(s).`;
      await renderOutreachData(false);
    } catch (err) {
      setError(err.message);
    } finally {
      btn.disabled = false;
      emailBtn.disabled = false;
    }
  });
  $('find-linkedin').addEventListener('click', async () => {
    const btn = $('find-linkedin');
    btn.disabled = true;
    btn.textContent = 'Generating keywords...';
    setError('');
    try {
      const filters = await send({ type: 'GENERATE_LINKEDIN_QUERIES' });
      const queries = filters?.queries || [];
      if (filters?.error) {
        setError(`AI search could not run. Showing profile-based suggestions instead. ${filters.error}`);
      }
      if (filters?.roleTitle) {
        $('market-filter-summary').textContent =
          `Market target: ${filters.roleTitle} · ${filters.experienceLevel} · ${filters.workMode}`;
      }
      renderQueryChips(queries);
      if (queries[0] && !filters?.error) {
        await send({ type: 'OPEN_TAB', url: buildLinkedInContentSearchUrl(queries[0]) });
      }
    } catch (error) {
      setError(error.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate & Search LinkedIn Posts';
    }
  });
  // Keeps the review list and the tracker current when they change elsewhere, such as another tab.
  function onStorageChanged(changes, area) {
    if (area !== 'local') return;
    if (!changes.learnedFields && !changes.applications && !changes.outreachLogs && !changes.marketFilters) return;
    if (!host.isConnected) {
      chrome.storage.onChanged.removeListener(onStorageChanged);
      return;
    }
    if (!isOpen) return;
    const work = [];
    if (changes.learnedFields) work.push(renderLearned());
    if (changes.applications) work.push(renderTracking());
    if (changes.outreachLogs || changes.marketFilters) work.push(renderOutreachData());
    Promise.all(work).catch((error) => setError(error.message));
  }

  chrome.storage.onChanged.addListener(onStorageChanged);

  async function recordCurrentApplied() {
    let job = current.job;
    let result = current.result;
    if (!job) {
      const scanned = await send({ type: 'SCAN' });
      if (!scanned?.job || scanned.job.kind !== 'job') return;
      job = scanned.job;
      const profile = await getProfile();
      result = profile ? scoreMatch(profile, job) : null;
      current = { job, result };
    }
    await runTrackerAction(() =>
      recordApplied(job, {
        score: result ? result.score : null,
        label: result ? result.label : null,
      }),
    );
  }

  return {
    open,
    close,
    isOpen: () => isOpen,
    recordCurrentApplied,
    toggle: () => (isOpen ? close() : open()),
    // Re-scans only while open, so a closed panel does no work on in-page navigation.
    refresh: () => (isOpen ? refresh() : Promise.resolve()),
  };
}
