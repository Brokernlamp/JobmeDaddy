import { scoreMatch } from '../core/matching.js';
import { isFilterActive } from '../core/listing-filter.js';
import { addSkills, splitSkillGaps } from '../core/skill-gap.js';
import { bandHistory, selectionRate } from '../core/selection.js';
import { getListingFilter, getProfile, saveListingFilter, saveProfile } from '../shared/storage.js';
import { confirmLearned, deleteLearned, editLearned, getLearnedFields } from '../shared/learned-store.js';
import { deleteApplication, getApplications, recordApplied, updateApplicationStatus } from '../shared/applications-store.js';
import { el, jobNodes, learnedNodes, listingNodes, reportNodes, resultsNodes, scoreNodes, skillGapNodes, trackerNodes } from './render.js';
import { PANEL_CSS, PANEL_HTML } from './panel-template.js';

const HOST_TAG = 'jobmedaddy-panel';
const OPEN_CLASS = 'jmd-open';
const MIN_JOB_TEXT = 200;
const AUTOFILL_LABEL = 'Autofill this application';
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
  let isOpen = false;
  let ranked = { href: '', listing: null, sorted: false };
  // The search-results filter, kept in chrome.storage.local so it applies on the next results page too.
  let listingFilter = { minScore: 0, hideApplied: false };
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
  function updateApplyCard() {
    $('apply-card').hidden = $('tracker').hidden && $('fill-report').hidden;
  }

  async function renderLearned() {
    const list = await getLearnedFields();
    const pending = list.filter((entry) => !entry.confirmed).length;
    $('learned-badge').textContent = `${pending} to review`;
    $('learned-badge').hidden = !pending;
    $('learned').replaceChildren(...learnedNodes(list, {
      confirm: (id) => runLearnedAction(() => confirmLearned(id)),
      edit: (id, value) => runLearnedAction(() => editLearned(id, value)),
      remove: (id) => runLearnedAction(() => deleteLearned(id)),
    }));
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

  // Shows the selection-rate card, and the tracker for the job on this page.
  async function renderTracking() {
    const apps = await getApplications();
    const { job, result } = current;
    const tracked = job ? apps.find((app) => app.url === job.url) || null : null;
    const others = apps.filter((app) => app !== tracked);
    const history = bandHistory(result ? result.score : null, others);
    $('tracker').replaceChildren(...trackerNodes({ job, result, tracked, history }, trackerHandlers));
    $('tracker').hidden = !job;
    updateApplyCard();
    $('results').replaceChildren(...resultsNodes(selectionRate(apps), apps, trackerHandlers));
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
        ? `Resume: ${profile.contact.fullName || 'parsed'} (${profile.skills.length} skills)`
        : 'No resume yet. Click Re-upload resume to add one.';
      $('resume-status').className = profile ? 'status ok' : 'status warn';
      $('autofill').disabled = !profile;
      $('autofill-hint').hidden = !!profile;
      $('rank').disabled = !profile;
      listingFilter = await getListingFilter();
      $('filter-min').value = String(listingFilter.minScore);
      $('filter-applied').checked = listingFilter.hideApplied;

      const { job } = await send({ type: 'SCAN' });
      const isListing = job?.kind === 'listing';
      const hasJob = !!job && job.kind === 'job' && job.pageText.length >= MIN_JOB_TEXT;
      $('page-type').textContent = hasJob ? 'Job posting' : isListing ? 'Job search results' : 'Other page';
      $('page-type').hidden = false;
      $('job').replaceChildren(...(hasJob
        ? jobNodes(job)
        : [el('p', isListing
          ? 'This is a job search results page. Use "Sort by match" below to rank these jobs.'
          : 'No job posting found on this page. You can still autofill an application form.', 'muted')]));
      $('job').hidden = false;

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

      // The sort applies to the page it was run on. A new URL starts again from the page order.
      $('listings-card').hidden = !isListing;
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
    $('listings').replaceChildren(...listingNodes(ranked.listing, { sorted: ranked.sorted }));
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

  async function onFilterChange() {
    listingFilter = { minScore: Number($('filter-min').value), hideApplied: $('filter-applied').checked };
    setError('');
    try {
      await saveListingFilter(listingFilter);
    } catch (error) {
      setError(error.message);
      return;
    }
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

  async function onAutofill() {
    const button = $('autofill');
    button.disabled = true;
    button.textContent = 'Filling...';
    setError('');
    try {
      const { report } = await send({ type: 'AUTOFILL' });
      $('fill-report').replaceChildren(...reportNodes(report));
      $('fill-report').hidden = false;
      updateApplyCard();
      $('fill-report').scrollIntoView({ block: 'start', behavior: 'smooth' });
      await renderLearned();
    } catch (error) {
      setError(error.message);
    } finally {
      button.textContent = AUTOFILL_LABEL;
      button.disabled = false;
    }
  }

  async function open() {
    setOpen(true);
    await refresh();
  }

  function close() {
    setOpen(false);
  }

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
  $('filter-applied').addEventListener('change', onFilterChange);
  $('reupload').addEventListener('click', () => {
    send({ type: 'OPEN_OPTIONS' }).catch((error) => setError(error.message));
  });

  // Keeps the review list and the tracker current when they change elsewhere, such as another tab.
  function onStorageChanged(changes, area) {
    if (area !== 'local') return;
    if (!changes.learnedFields && !changes.applications) return;
    if (!host.isConnected) {
      chrome.storage.onChanged.removeListener(onStorageChanged);
      return;
    }
    if (!isOpen) return;
    const work = [];
    if (changes.learnedFields) work.push(renderLearned());
    if (changes.applications) work.push(renderTracking());
    Promise.all(work).catch((error) => setError(error.message));
  }

  chrome.storage.onChanged.addListener(onStorageChanged);

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    // Re-scans only while open, so a closed panel does no work on in-page navigation.
    refresh: () => (isOpen ? refresh() : Promise.resolve()),
  };
}
