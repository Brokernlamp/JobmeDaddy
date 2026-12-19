// Pure sync helpers for Phase 2 extension <-> backend integration.
// No DOM or chrome access, so it runs under Node tests.

/**
 * Last-write-wins merge keyed by `clientId`.
 * @template {{clientId: string, updatedAt: number}} T
 * @param {T[]} local
 * @param {T[]} remote
 * @returns {T[]}
 */
export function mergeByClientId(local = [], remote = []) {
  const byId = new Map();
  for (const item of local) {
    if (item?.clientId) byId.set(item.clientId, item);
  }
  for (const item of remote) {
    if (!item?.clientId) continue;
    const prev = byId.get(item.clientId);
    if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(item.clientId, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function toSyncApplication(app) {
  return {
    clientId: app.id,
    url: app.url,
    title: app.title || 'Untitled role',
    company: app.company || '',
    source: app.source || '',
    score: app.score ?? null,
    label: app.label ?? null,
    status: app.status || 'applied',
    appliedAt: app.appliedAt || app.updatedAt || Date.now(),
    updatedAt: app.updatedAt || app.appliedAt || Date.now(),
    deletedAt: app.deletedAt ?? null,
  };
}

export function fromSyncApplication(item) {
  return {
    id: item.clientId,
    url: item.url,
    title: item.title || 'Untitled role',
    company: item.company || '',
    source: item.source || '',
    score: item.score ?? null,
    label: item.label ?? null,
    status: item.status || 'applied',
    appliedAt: item.appliedAt || item.updatedAt,
    updatedAt: item.updatedAt,
  };
}

export function toSyncLearned(entry) {
  return {
    clientId: entry.id,
    labelKey: entry.labelKey || '',
    nameKey: entry.nameKey || '',
    contextKey: entry.contextKey || '',
    kind: entry.kind === 'textarea' ? 'textarea' : 'text',
    label: entry.label || '',
    value: entry.value || '',
    site: entry.site || '',
    confirmed: Boolean(entry.confirmed),
    confidence: Number(entry.confidence) || 1,
    lastUsedAt: entry.lastUsedAt || entry.updatedAt || Date.now(),
    updatedAt: entry.updatedAt || entry.lastUsedAt || Date.now(),
    deletedAt: entry.deletedAt ?? null,
  };
}

export function fromSyncLearned(item) {
  return {
    id: item.clientId,
    labelKey: item.labelKey || '',
    nameKey: item.nameKey || '',
    contextKey: item.contextKey || '',
    kind: item.kind === 'textarea' ? 'textarea' : 'text',
    label: item.label || '',
    value: item.value || '',
    site: item.site || '',
    confirmed: Boolean(item.confirmed),
    confidence: Number(item.confidence) || 1,
    lastUsedAt: item.lastUsedAt || item.updatedAt,
    updatedAt: item.updatedAt,
  };
}

export function toSyncResume(profile, resumeFile) {
  if (!profile) return [];
  return [
    {
      clientId: profile.clientId || 'default',
      label: profile.label || 'Default',
      parsedJson: profile,
      rawFileName: resumeFile?.name ?? null,
      rawFileType: resumeFile?.type ?? null,
      isDefault: true,
      updatedAt: profile.updatedAt || Date.now(),
      deletedAt: null,
    },
  ];
}

export function toSyncOutreach(log) {
  return {
    clientId: log.id,
    channel: log.channel === 'whatsapp' ? 'whatsapp' : 'email',
    recipient: log.recipient || '',
    recipientName: log.recipientName || '',
    roleTitle: log.roleTitle || '',
    postUrl: log.postUrl || '',
    subject: log.subject || '',
    messageBody: log.messageBody || '',
    matchScore: log.matchScore ?? null,
    status: log.status || 'sent',
    sentAt: log.sentAt || log.updatedAt || Date.now(),
    updatedAt: log.updatedAt || log.sentAt || Date.now(),
    deletedAt: log.deletedAt ?? null,
  };
}

export function fromSyncOutreach(item) {
  return {
    id: item.clientId,
    channel: item.channel === 'whatsapp' ? 'whatsapp' : 'email',
    recipient: item.recipient || '',
    recipientName: item.recipientName || '',
    roleTitle: item.roleTitle || '',
    postUrl: item.postUrl || '',
    subject: item.subject || '',
    messageBody: item.messageBody || '',
    matchScore: item.matchScore ?? null,
    status: item.status || 'sent',
    sentAt: item.sentAt || item.updatedAt,
    updatedAt: item.updatedAt,
  };
}

export function formatSyncStatus({ linked, syncing, lastSyncedAt, offline, error }, now = Date.now()) {
  if (!linked) return 'Not linked';
  if (syncing) return 'Syncing...';
  if (offline) return 'Offline, will sync';
  if (error) return 'Sync error';
  if (!lastSyncedAt) return 'Linked';
  const diffSec = Math.max(0, Math.floor((now - lastSyncedAt) / 1000));
  if (diffSec < 60) return 'Synced just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Synced ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Synced ${diffHr}h ago`;
}
