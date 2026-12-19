// Persists sent/drafted outreach messages and LLM-picked LinkedIn market search filters in chrome.storage.local.

const OUTREACH_KEY = 'outreachLogs';
const MARKET_FILTERS_KEY = 'marketFilters';
let pending = Promise.resolve();

export async function getOutreachLogs() {
  const { [OUTREACH_KEY]: list = [] } = await chrome.storage.local.get(OUTREACH_KEY);
  return Array.isArray(list) ? list : [];
}

export function recordOutreach({
  channel,
  recipient,
  recipientName = '',
  roleTitle = '',
  postUrl = '',
  subject = '',
  messageBody = '',
  matchScore = null,
  status = 'sent',
}) {
  const now = Date.now();
  const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const entry = {
    id,
    channel: channel === 'whatsapp' ? 'whatsapp' : 'email',
    recipient: String(recipient || ''),
    recipientName: String(recipientName || ''),
    roleTitle: String(roleTitle || ''),
    postUrl: String(postUrl || ''),
    subject: String(subject || ''),
    messageBody: String(messageBody || ''),
    matchScore: matchScore ?? null,
    status,
    sentAt: now,
    updatedAt: now,
  };

  const run = pending.then(async () => {
    const list = await getOutreachLogs();
    const next = [entry, ...list].slice(0, 500);
    await chrome.storage.local.set({ [OUTREACH_KEY]: next });
    return entry;
  });
  pending = run.catch(() => {});
  return run;
}

export async function getMarketFilters() {
  const { [MARKET_FILTERS_KEY]: filters = null } = await chrome.storage.local.get(MARKET_FILTERS_KEY);
  return filters;
}

export async function saveMarketFilters(filters) {
  await chrome.storage.local.set({ [MARKET_FILTERS_KEY]: filters });
}
