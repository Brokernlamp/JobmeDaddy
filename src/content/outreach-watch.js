import { scoreCard } from '../core/listing-rank.js';
import {
  buildGmailComposeUrl,
  buildOutreachDraft,
  buildWhatsAppUrl,
  extractContacts,
  isHiringPostText,
} from '../core/outreach.js';
import { recordApplied } from '../shared/applications-store.js';

const LINKEDIN_HOST = /(^|\.)linkedin\.com$/i;
const POST_SELECTOR =
  'li.reusable-search__result-container, .feed-shared-update-v2, [data-urn*="urn:li:activity"], [data-chameleon-result-urn]';

function findPostNodes(doc) {
  const raw = [...doc.querySelectorAll(POST_SELECTOR)];
  return raw.filter((el) => !raw.some((other) => other !== el && other.contains(el)));
}

export function expandCollapsedPosts(doc) {
  const buttons = doc.querySelectorAll(
    'button.feed-shared-inline-show-more-text__see-more-less-button, button[aria-label*="see more" i], button[class*="see-more" i]',
  );
  let clicked = 0;
  for (const btn of buttons) {
    if (btn.closest('jobmedaddy-panel')) continue;
    const text = (btn.innerText || btn.textContent || '').trim().toLowerCase();
    if (!text || text.includes('less')) continue;
    btn.click();
    clicked++;
  }
  return clicked;
}

function clickLoadMoreResults(doc) {
  const buttons = doc.querySelectorAll(
    'button.scaffold-finite-scroll__load-button, button[aria-label*="more results" i], button[aria-label*="load more" i]',
  );
  let clicked = 0;
  for (const btn of buttons) {
    if (btn.closest('jobmedaddy-panel') || btn.disabled) continue;
    btn.click();
    clicked++;
  }
  return clicked;
}

export async function scrollAndCollectContacts(doc, win, profile = null) {
  expandCollapsedPosts(doc);
  let lastHeight = doc.documentElement?.scrollHeight || 0;
  let stagnantSteps = 0;
  for (let step = 0; step < 12; step++) {
    clickLoadMoreResults(doc);
    win.scrollTo({ top: doc.documentElement?.scrollHeight || win.innerHeight * (step + 1), behavior: 'auto' });
    await new Promise((r) => setTimeout(r, 650));
    expandCollapsedPosts(doc);
    const nextHeight = doc.documentElement?.scrollHeight || 0;
    if (nextHeight <= lastHeight) {
      stagnantSteps++;
      if (stagnantSteps >= 2) break;
    } else {
      stagnantSteps = 0;
      lastHeight = nextHeight;
    }
  }
  win.scrollTo({ top: 0, behavior: 'auto' });
  await new Promise((r) => setTimeout(r, 200));
  return collectPageContacts(doc, profile);
}

function cleanText(node) {
  return (node ? node.innerText || node.textContent || '' : '').replace(/\s+/g, ' ').trim();
}

function firstMeaningfulLine(rawText) {
  return String(rawText || '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length >= 6)
    ?.slice(0, 90) || 'Hiring Post';
}

function postAuthor(post) {
  return (
    cleanText(post.querySelector('.update-components-actor__name, .update-components-actor__title, [data-anonymize="person-name"]')) ||
    'LinkedIn Post'
  );
}

function postBodyText(post) {
  const body = post.querySelector('.feed-shared-update-v2__description, .update-components-text, .feed-shared-text');
  return (body ? body.innerText || body.textContent || '' : post.innerText || '').trim();
}

function postPermalink(post) {
  const link = post.querySelector('a[href*="/feed/update/"], a[href*="/posts/"]');
  return link?.href || location.href;
}

function makeButton(doc, label, style) {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.style.cssText = style;
  return btn;
}

function renderOutreachCard(post, { author, roleTitle, body, url, emails, phones, match, profile }) {
  if (post.querySelector(':scope > [data-jmd-outreach="true"]')) return;
  const doc = post.ownerDocument;
  const card = doc.createElement('div');
  card.dataset.jmdOutreach = 'true';
  card.style.cssText = [
    'margin:0 0 10px 0',
    'padding:10px 12px',
    'border-radius:12px',
    'border:1px solid #99F6E4',
    'background:#F0FDFA',
    'color:#134E4A',
    'font:12px/1.4 "Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif',
    'display:flex',
    'flex-direction:column',
    'gap:8px',
  ].join(';');

  const top = doc.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';

  const title = doc.createElement('strong');
  title.textContent = `JobMeDaddy Outreach · ${author}`;
  title.style.cssText = 'font-size:12px;color:#134E4A;';
  top.append(title);

  if (match?.score !== null && match?.score !== undefined) {
    const pill = doc.createElement('span');
    pill.textContent = `${match.score}% match`;
    pill.style.cssText =
      'padding:2px 8px;border-radius:999px;background:#CCFBF1;color:#115E59;border:1px solid #5EEAD4;font-weight:700;font-size:11px;';
    top.append(pill);
  }
  card.append(top);

  const draft = buildOutreachDraft({ profile });

  const baseBtn =
    'padding:5px 10px;border-radius:7px;border:1px solid #CBD5E1;background:#FFFFFF;color:#134E4A;font:600 11px/1.2 inherit;cursor:pointer;';
  const ctaBtn =
    'padding:5px 10px;border-radius:7px;border:1px solid #EA580C;background:#EA580C;color:#000000;font:700 11px/1.2 inherit;cursor:pointer;';
  const waBtn =
    'padding:5px 10px;border-radius:7px;border:1px solid #0D9488;background:#0D9488;color:#FFFFFF;font:600 11px/1.2 inherit;cursor:pointer;';

  for (const email of emails) {
    const row = doc.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

    const label = doc.createElement('span');
    label.textContent = email;
    label.style.cssText = 'font-weight:600;color:#0F766E;margin-right:4px;';
    row.append(label);

    const sendBtn = makeButton(doc, 'Send Cold Email', ctaBtn);
    sendBtn.addEventListener('click', async () => {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Preparing...';
      try {
        const opened = await chrome.runtime
          .sendMessage({
            type: 'OPEN_GMAIL_COMPOSE',
            to: email,
            subject: draft.subject,
            body: draft.body,
          })
          .catch(() => null);

        if (!opened || opened.error) {
          window.open(buildGmailComposeUrl({ to: email, ...draft }), '_blank', 'noopener');
        }

        await chrome.runtime
          .sendMessage({
            type: 'RECORD_OUTREACH',
            entry: {
              channel: 'email',
              recipient: email,
              recipientName: author,
              roleTitle,
              postUrl: url,
              subject: draft.subject,
              messageBody: draft.body,
              matchScore: match?.score ?? match?.roleScore ?? null,
              status: 'sent',
            },
          })
          .catch(() => {});
        sendBtn.textContent = 'Opened & Logged';
      } catch {
        window.open(buildGmailComposeUrl({ to: email, ...draft }), '_blank', 'noopener');
        sendBtn.textContent = 'Send Cold Email';
      } finally {
        sendBtn.disabled = false;
      }
    });

    const copy = makeButton(doc, 'Copy email', baseBtn);
    copy.addEventListener('click', () => {
      navigator.clipboard?.writeText(email).catch(() => {});
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = 'Copy email'; }, 1500);
    });

    row.append(sendBtn, copy);
    card.append(row);
  }

  for (const phone of phones) {
    const row = doc.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

    const label = doc.createElement('span');
    label.textContent = phone.display;
    label.style.cssText = 'font-weight:600;color:#0F766E;margin-right:4px;';
    row.append(label);

    const wa = makeButton(doc, 'Send WhatsApp', waBtn);
    wa.addEventListener('click', async () => {
      window.open(buildWhatsAppUrl({ phoneDigits: phone.digits, text: draft.body }), '_blank', 'noopener');
      await chrome.runtime.sendMessage({
        type: 'RECORD_OUTREACH',
        entry: {
          channel: 'whatsapp',
          recipient: phone.display,
          recipientName: author,
          roleTitle,
          postUrl: url,
          subject: '',
          messageBody: draft.body,
          matchScore: match?.score ?? match?.roleScore ?? null,
          status: 'sent',
        },
      }).catch(() => {});
      wa.textContent = 'Logged & Opened';
    });

    const copy = makeButton(doc, 'Copy phone', baseBtn);
    copy.addEventListener('click', () => {
      navigator.clipboard?.writeText(phone.display).catch(() => {});
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = 'Copy phone'; }, 1500);
    });

    row.append(wa, copy);
    card.append(row);
  }

  const footer = doc.createElement('div');
  footer.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;';
  const saveBtn = makeButton(doc, 'Save to Tracker', baseBtn);
  saveBtn.addEventListener('click', async () => {
    await recordApplied(
      { url, title: roleTitle, company: author, source: 'linkedin-post' },
      { score: match?.score ?? null, label: match?.label ?? null },
    );
    saveBtn.textContent = 'Saved';
    saveBtn.disabled = true;
  });
  footer.append(saveBtn);
  card.append(footer);

  post.prepend(card);
}

export function collectPageContacts(doc, profile = null) {
  const results = [];
  const seenKey = new Set();
  const posts = findPostNodes(doc);
  const nodes = posts.length > 0 ? posts : doc.body ? [doc.body] : [];

  for (const node of nodes) {
    if (node.closest?.('jobmedaddy-panel')) continue;
    const body = posts.length > 0 ? postBodyText(node) : (node.innerText || '').trim();
    if (!body) continue;
    if (posts.length > 0 && !isHiringPostText(body)) continue;
    const { emails, phones } = extractContacts(body);
    if (emails.length === 0 && phones.length === 0) continue;

    const author = posts.length > 0 ? postAuthor(node) : location.hostname;
    const roleTitle = posts.length > 0 ? firstMeaningfulLine(body) : 'Page Contact';
    const url = posts.length > 0 ? postPermalink(node) : location.href;
    const match = profile
      ? scoreCard(profile, { title: roleTitle, company: author, snippet: body, tags: [] })
      : null;

    const key = `${emails[0] || ''}|${phones[0]?.digits || ''}|${roleTitle}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);

    results.push({
      author,
      roleTitle,
      body: body.slice(0, 900),
      url,
      emails,
      phones,
      matchScore: match?.score ?? match?.roleScore ?? null,
      matchedSkills: match?.matched || [],
    });
  }
  return results;
}

export function startOutreachWatch() {
  if (!LINKEDIN_HOST.test(location.hostname) || window.top !== window) return;

  let timer = null;

  async function scanPosts() {
    expandCollapsedPosts(document);
    const posts = findPostNodes(document);
    if (posts.length === 0) return;

    let profile = null;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_BADGE_DATA' });
      profile = res?.profile || null;
    } catch {
      profile = null;
    }

    for (const post of posts) {
      if (post.querySelector(':scope > [data-jmd-outreach="true"]')) continue;
      const body = postBodyText(post);
      if (!isHiringPostText(body)) continue;
      const { emails, phones } = extractContacts(body);
      if (emails.length === 0 && phones.length === 0) continue;

      const author = postAuthor(post);
      const roleTitle = firstMeaningfulLine(body);
      const match = profile
        ? scoreCard(profile, { title: roleTitle, company: author, snippet: body, tags: [] })
        : null;

      renderOutreachCard(post, {
        author,
        roleTitle,
        body,
        url: postPermalink(post),
        emails,
        phones,
        match,
        profile,
      });
    }
  }

  scanPosts();

  const observer = new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      scanPosts();
    }, 450);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
