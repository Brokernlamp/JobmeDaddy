export type ApplicationStatus = 'applied' | 'interview' | 'offer' | 'rejected' | 'no_response';

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: 'Applied, no reply yet',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  no_response: 'No response',
};

export const BAND_LABELS = ['Strong match', 'Good match', 'Partial match', 'Weak match'] as const;
const SELECTED_STATUSES = new Set<ApplicationStatus>(['interview', 'offer']);

export interface DashboardApplication {
  id: string;
  job_title: string;
  company: string;
  source_portal: string;
  job_url: string;
  match_score: number | null;
  score_label: string | null;
  status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
}

export interface SelectionStats {
  total: number;
  pending: number;
  decided: number;
  selected: number;
  rate: number | null;
  bands: Array<{ label: string; decided: number; selected: number; rate: number | null }>;
}

const percent = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

export function computeSelectionStats(apps: DashboardApplication[]): SelectionStats {
  const decided = apps.filter((a) => a.status !== 'applied');
  const selected = decided.filter((a) => SELECTED_STATUSES.has(a.status)).length;
  const bands = BAND_LABELS.map((label) => {
    const inBand = decided.filter((a) => a.score_label === label);
    const bandSelected = inBand.filter((a) => SELECTED_STATUSES.has(a.status)).length;
    return {
      label,
      decided: inBand.length,
      selected: bandSelected,
      rate: percent(bandSelected, inBand.length),
    };
  });

  return {
    total: apps.length,
    pending: apps.length - decided.length,
    decided: decided.length,
    selected,
    rate: percent(selected, decided.length),
    bands,
  };
}

export function filterApplications(
  apps: DashboardApplication[],
  {
    status = 'all',
    search = '',
    minScore = 0,
  }: { status?: string; search?: string; minScore?: number },
): DashboardApplication[] {
  const query = search.trim().toLowerCase();
  return apps.filter((app) => {
    if (status !== 'all' && app.status !== status) return false;
    if (minScore > 0 && (app.match_score == null || app.match_score < minScore)) return false;
    if (query) {
      const hay = `${app.job_title} ${app.company} ${app.source_portal}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection while preserving plain text.
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function applicationsToCsv(apps: DashboardApplication[]): string {
  const header = [
    'Title',
    'Company',
    'Portal',
    'Status',
    'Match Score',
    'Score Band',
    'Applied At',
    'Updated At',
    'URL',
  ];
  const rows = apps.map((app) =>
    [
      app.job_title,
      app.company,
      app.source_portal,
      app.status,
      app.match_score ?? '',
      app.score_label ?? '',
      app.applied_at,
      app.updated_at,
      app.job_url,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\r\n');
}
