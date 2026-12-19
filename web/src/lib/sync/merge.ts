export interface SyncRecord {
  clientId: string;
  updatedAt: number;
  deletedAt?: number | null;
}

/**
 * Last-write-wins merge keyed by `clientId`.
 * Records with a newer `updatedAt` win; ties keep the incoming/remote record deterministically.
 */
export function mergeLastWriteWins<T extends SyncRecord>(local: T[], remote: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of local) {
    if (item?.clientId) byId.set(item.clientId, item);
  }
  for (const item of remote) {
    if (!item?.clientId) continue;
    const prev = byId.get(item.clientId);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      byId.set(item.clientId, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface SyncApplication extends SyncRecord {
  url: string;
  title: string;
  company: string;
  source: string;
  score: number | null;
  label: string | null;
  status: 'applied' | 'interview' | 'offer' | 'rejected' | 'no_response';
  appliedAt: number;
  jdRawText?: string | null;
  jdScrapedAt?: number | null;
  resumeProfileClientId?: string | null;
}

export interface SyncLearnedAnswer extends SyncRecord {
  labelKey: string;
  nameKey: string;
  contextKey: string;
  kind: 'text' | 'textarea';
  label: string;
  value: string;
  site: string;
  confirmed: boolean;
  confidence: number;
  lastUsedAt: number;
}

export interface SyncResumeProfile extends SyncRecord {
  label: string;
  parsedJson: Record<string, unknown>;
  rawFileName?: string | null;
  rawFileType?: string | null;
  isDefault: boolean;
}

export interface SyncOutreachLog extends SyncRecord {
  channel: 'email' | 'whatsapp';
  recipient: string;
  recipientName: string;
  roleTitle: string;
  postUrl: string;
  subject: string;
  messageBody: string;
  matchScore: number | null;
  status: 'drafted' | 'sent' | 'failed';
  sentAt: number;
}
