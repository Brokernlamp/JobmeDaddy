'use client';

import { useMemo, useState } from 'react';
import {
  computeSelectionStats,
  filterApplications,
  STATUS_LABELS,
  type ApplicationStatus,
  type DashboardApplication,
} from '@/lib/dashboard/applications';

interface Props {
  initialApplications: DashboardApplication[];
}

export function ApplicationsTable({ initialApplications }: Props) {
  const [apps, setApps] = useState<DashboardApplication[]>(initialApplications);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [minScore, setMinScore] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => computeSelectionStats(apps), [apps]);
  const filtered = useMemo(
    () => filterApplications(apps, { status: statusFilter, search, minScore }),
    [apps, statusFilter, search, minScore],
  );

  async function handleStatusChange(id: string, nextStatus: ApplicationStatus) {
    setBusyId(id);
    setError(null);
    const prev = apps;
    setApps((list) => list.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)));

    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status');
      setApps((list) => list.map((a) => (a.id === id ? data.application : a)));
    } catch (err) {
      setApps(prev);
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);
    const prev = apps;
    setApps((list) => list.filter((a) => a.id !== id));

    try {
      const res = await fetch(`/api/applications/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove application');
    } catch (err) {
      setApps(prev);
      setError(err instanceof Error ? err.message : 'Remove failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>Selection Rate</h2>
            <p className="muted" style={{ margin: '0.25rem 0 0' }}>
              {stats.decided > 0
                ? `${stats.selected} interview/offer out of ${stats.decided} decided (${stats.pending} pending)`
                : `${stats.total} tracked (${stats.pending} pending — update statuses as you hear back)`}
            </p>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--accent)' }}>
            {stats.rate !== null ? `${stats.rate}%` : '—'}
          </div>
        </div>

        {stats.decided > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginTop: '1rem' }}>
            {stats.bands.map((band) => (
              <div key={band.label} style={{ padding: '0.65rem 0.8rem', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)' }}>
                <div className="muted" style={{ fontSize: '0.8rem' }}>{band.label}</div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  {band.rate !== null ? `${band.rate}%` : '—'}
                </div>
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  {band.selected}/{band.decided} decided
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0 }}>Applications ({filtered.length})</h2>
          <a href="/api/applications/export" className="btn btn-secondary">
            Export CSV
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
          <input
            className="input"
            style={{ marginTop: 0 }}
            type="search"
            placeholder="Search title, company, portal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            style={{ marginTop: 0 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_LABELS) as ApplicationStatus[]).map((key) => (
              <option key={key} value={key}>
                {STATUS_LABELS[key]}
              </option>
            ))}
          </select>
          <select
            className="input"
            style={{ marginTop: 0 }}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
          >
            <option value={0}>Any match score</option>
            <option value={40}>40+ score</option>
            <option value={60}>60+ score</option>
            <option value={80}>80+ score</option>
          </select>
        </div>

        {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}

        {filtered.length === 0 ? (
          <p className="muted">
            {apps.length === 0
              ? 'No synced applications yet. Link your Chrome extension and run a sync.'
              : 'No applications match the current filters.'}
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', color: 'var(--muted)' }}>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Role</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Portal</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Match</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Applied</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Status</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((app) => (
                  <tr key={app.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.65rem 0.5rem' }}>
                      <a href={app.job_url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, color: 'var(--text)', textDecoration: 'none' }}>
                        {app.job_title}
                      </a>
                      {app.company ? <div className="muted" style={{ fontSize: '0.82rem' }}>{app.company}</div> : null}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem' }} className="muted">{app.source_portal || '—'}</td>
                    <td style={{ padding: '0.65rem 0.5rem' }}>
                      {app.match_score !== null ? (
                        <span className="pill">{app.match_score}%</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem' }} className="muted">
                      {new Date(app.applied_at).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem' }}>
                      <select
                        className="input"
                        style={{ marginTop: 0, padding: '0.35rem 0.5rem', width: 'auto' }}
                        value={app.status}
                        disabled={busyId === app.id}
                        onChange={(e) => handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                      >
                        {(Object.keys(STATUS_LABELS) as ApplicationStatus[]).map((key) => (
                          <option key={key} value={key}>
                            {STATUS_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-danger"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                        disabled={busyId === app.id}
                        onClick={() => handleDelete(app.id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
