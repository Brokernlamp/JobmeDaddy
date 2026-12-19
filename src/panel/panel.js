import { scoreMatch } from '../core/matching.js';
import { isFilterActive, DEFAULT_LISTING_FILTER } from '../core/listing-filter.js';
import { addSkills, splitSkillGaps } from '../core/skill-gap.js';
import { bandHistory, selectionRate } from '../core/selection.js';
import { formatSyncStatus } from '../core/sync.js';
import { buildCustomLinkedInQuery, buildLinkedInContentSearchUrl } from '../core/gemini.js';
import { buildGmailComposeUrl, buildOutreachDraft, buildWhatsAppUrl } from '../core/outreach.js';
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
      syncFilterControls(listingFilter);

      const { job } = await send({ type: 'SCAN' });
      const isListing = job?.kind === 'listing';
      const hasJob = !!job && job.kind === 'job' && job.pageText.length >= MIN_JOB_TEXT;
      const isLinkedInContent = /(^|\.)linkedin\.com$/i.test(location.hostname) && /^\/search\/results\/content/i.test(location.pathname);

      if (profile && !$('outreach-keywords').value.trim()) {
        const defaultRole = profile.experience?.[0]?.title?.trim() || (profile.skills || []).slice(0, 2).join(' ');
        if (defaultRole) $('outreach-keywords').value = defaultRole;
      }

      if (!hasJob && !isListing) {
        setActiveTab('outreach');
      } else if (isLinkedInContent) {
        setActiveTab('outreach');
      } else {
        setActiveTab('match');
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
    const total = ranked.listing.listings.length;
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
      setActiveTab('apply');
      $('fill-report').scrollIntoView({ block: 'start', behavior: 'smooth' });
      await renderLearned();
    } catch (error) {
      setError(error.message);
    } finally {
      button.textContent = AUTOFILL_LABEL;
      button.disabled = false;
    }
  }

  let isLinked = false;
  let lastPageContacts = [];

  async function renderSyncStatus() {
    try {
      const { sync } = await send({ type: 'GET_SYNC_STATE' });
      isLinked = Boolean(sync?.linked);
      $('sync-status').textContent = formatSyncStatus(sync || { linked: false });
      $('sync-action').textContent = isLinked ? 'Sync' : 'Link';
    } catch {
      $('sync-status').textContent = 'Not linked';
      $('sync-action').textContent = 'Link';
    }
  }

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
          row.className = 'app-row';
          const titleWrap = document.createElement('label');
          titleWrap.style.cssText = 'display:flex;align-items:flex-start;gap:8px;cursor:pointer;';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.checked = true;
          check.dataset.contactSelect = 'true';
          check.style.marginTop = '3px';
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
          const title = el('div', `${item.author}${item.matchScore != null ? ` · ${item.matchScore}%` : ''}`, 'app-title');
          title.append(el('p', item.roleTitle, 'muted'));
          titleWrap.append(check, title);
          row.append(titleWrap);

          const actions = document.createElement('div');
          actions.className = 'learned-actions';
          const draft = buildOutreachDraft({
            profile,
            roleTitle: item.roleTitle,
            company: item.author,
            matchedSkills: item.matchedSkills || [],
          });

          for (const email of item.emails) {
            const btn = el('button', `Send Email (${email})`, 'small confirm');
            btn.type = 'button';
            btn.addEventListener('click', async () => {
              btn.disabled = true;
              btn.textContent = 'Preparing...';
              try {
                let finalDraft = draft;
                try {
                  const res = await send({
                    type: 'GENERATE_COLD_EMAIL',
                    postText: item.body,
                    roleTitle: item.roleTitle,
                    company: item.author,
                    matchedSkills: item.matchedSkills || [],
                  });
                  if (res?.subject && res?.body) finalDraft = res;
                } catch {
                  finalDraft = draft;
                }
                await send({
                  type: 'OPEN_GMAIL_COMPOSE',
                  to: email,
                  subject: finalDraft.subject,
                  body: finalDraft.body,
                }).catch(() => {
                  window.open(buildGmailComposeUrl({ to: email, ...finalDraft }), '_blank', 'noopener');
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
        contactsBox.replaceChildren(el('p', `${contacts.length} contact post(s) found on this page.`, 'muted'), cList);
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
    await Promise.all([refresh(), renderSyncStatus(), renderOutreachData()]);
  }

  function close() {
    setOpen(false);
  }

  const tabButtons = [...root.querySelectorAll('[role="tab"]')];
  function setActiveTab(name) {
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
  $('reupload').addEventListener('click', () => {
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
    let sentCount = 0;

    try {
      for (const item of targets) {
        for (const email of item.emails) {
          statusEl.textContent = `Preparing email ${sentCount + 1}/${targets.length} (${email})...`;
          const fallbackDraft = buildOutreachDraft({
            profile,
            roleTitle: item.roleTitle,
            company: item.author,
            matchedSkills: item.matchedSkills || [],
          });
          let finalDraft = fallbackDraft;
          try {
            const res = await send({
              type: 'GENERATE_COLD_EMAIL',
              postText: item.body,
              roleTitle: item.roleTitle,
              company: item.author,
              matchedSkills: item.matchedSkills || [],
            });
            if (res?.subject && res?.body) finalDraft = res;
          } catch {
            finalDraft = fallbackDraft;
          }
          await send({
            type: 'OPEN_GMAIL_COMPOSE',
            to: email,
            subject: finalDraft.subject,
            body: finalDraft.body,
          }).catch(() => {});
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
          sentCount++;
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      statusEl.textContent = `Opened & logged ${sentCount} Gmail compose tab(s) with resume attached.`;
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
          const draft = buildOutreachDraft({
            profile,
            roleTitle: item.roleTitle,
            company: item.author,
            matchedSkills: item.matchedSkills || [],
          });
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
      if (filters?.roleTitle) {
        $('market-filter-summary').textContent =
          `Market target: ${filters.roleTitle} · ${filters.experienceLevel} · ${filters.workMode}`;
      }
      renderQueryChips(queries);
      if (queries[0]) {
        await send({ type: 'OPEN_TAB', url: buildLinkedInContentSearchUrl(queries[0]) });
      }
    } catch (error) {
      setError(error.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate & Search LinkedIn Posts';
    }
  });
  $('sync-action').addEventListener('click', async () => {
    if (!isLinked) {
      send({ type: 'OPEN_LINK_PAGE' }).catch((error) => setError(error.message));
      return;
    }
    $('sync-status').textContent = 'Syncing...';
    try {
      const { sync } = await send({ type: 'SYNC_NOW' });
      isLinked = Boolean(sync?.linked);
      $('sync-status').textContent = formatSyncStatus(sync || { linked: false });
      await Promise.all([renderLearned(), renderTracking()]);
    } catch (error) {
      setError(error.message);
    }
  });

  // Keeps the review list and the tracker current when they change elsewhere, such as another tab.
  function onStorageChanged(changes, area) {
    if (area !== 'local') return;
    if (!changes.learnedFields && !changes.applications && !changes.syncState && !changes.syncAuth && !changes.outreachLogs && !changes.marketFilters) return;
    if (!host.isConnected) {
      chrome.storage.onChanged.removeListener(onStorageChanged);
      return;
    }
    if (!isOpen) return;
    const work = [];
    if (changes.learnedFields) work.push(renderLearned());
    if (changes.applications) work.push(renderTracking());
    if (changes.syncState || changes.syncAuth) work.push(renderSyncStatus());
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
    const { sync } = await send({ type: 'GET_SYNC_STATE' }).catch(() => ({ sync: null }));
    if (sync?.linked) {
      send({ type: 'SYNC_NOW' }).catch(() => {});
    }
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
