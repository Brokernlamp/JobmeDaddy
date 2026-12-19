import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import type { DashboardApplication } from '@/lib/dashboard/applications';
import { ApplicationsTable } from './applications-table';
import { AutoLinkBridge } from './auto-link-bridge';
import { SignOutControls } from './signout-controls';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [appsRes, resumesRes, learnedRes, sessionsRes, outreachRes] = await Promise.all([
    supabase
      .from('applications')
      .select('id, job_title, company, source_portal, job_url, match_score, score_label, status, applied_at, updated_at')
      .is('deleted_at', null)
      .order('applied_at', { ascending: false }),
    supabase.from('resume_profiles').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('learned_answers').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('extension_sessions').select('id', { count: 'exact', head: true }).is('revoked_at', null),
    supabase
      .from('outreach_logs')
      .select('id, channel, recipient, recipient_name, role_title, post_url, subject, match_score, status, sent_at')
      .is('deleted_at', null)
      .order('sent_at', { ascending: false })
      .limit(30),
  ]);

  const applications = (appsRes.data ?? []) as DashboardApplication[];
  const outreachLogs = outreachRes.data ?? [];

  return (
    <main className="container">
      <AutoLinkBridge />
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <span className="pill">Signed in as {user.email}</span>
          <h1 style={{ margin: '0.5rem 0 0' }}>JobMeDaddy Dashboard</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <Link href="/link-extension" className="btn btn-primary">
            Link Extension
          </Link>
          <SignOutControls />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">Applications</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{applications.length}</div>
        </div>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">Resume Profiles</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{resumesRes.count ?? 0}</div>
        </div>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">Learned Answers</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{learnedRes.count ?? 0}</div>
        </div>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">Linked Extensions</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{sessionsRes.count ?? 0}</div>
        </div>
      </div>

      <ApplicationsTable initialApplications={applications} />

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Outreach Messages Sent ({outreachLogs.length})</h2>
        {outreachLogs.length === 0 ? (
          <p className="muted">No outreach messages logged yet. Use the extension on LinkedIn hiring posts to send &amp; log messages.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
            {outreachLogs.map((log) => (
              <li
                key={log.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                  borderBottom: '1px solid var(--border)',
                  paddingBottom: '0.6rem',
                }}
              >
                <div>
                  <strong>{log.role_title || 'Hiring Post'}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {log.channel.toUpperCase()} → {log.recipient}
                    {log.recipient_name ? ` (${log.recipient_name})` : ''}
                    {log.subject ? ` · ${log.subject}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {log.match_score !== null ? <span className="pill">{log.match_score}%</span> : null}
                  <span className="pill">{log.status}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
