import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let userEmail: string | null = null;
  try {
    const supabase = await createServerSupabase();
    const { data } = await supabase.auth.getUser();
    userEmail = data.user?.email ?? null;
  } catch {
    // Env vars not configured yet during local setup
  }

  return (
    <main className="container">
      <div className="card">
        <span className="pill">JobMeDaddy Phase 2</span>
        <h1 style={{ marginTop: '0.75rem', marginBottom: '0.5rem' }}>
          Your job search, synced across devices.
        </h1>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          Your resume is never sent to a job portal&apos;s server through us — autofill happens
          locally in your browser.
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {userEmail ? (
            <>
              <Link href="/dashboard" className="btn btn-primary">
                Open Dashboard
              </Link>
              <Link href="/link-extension" className="btn btn-secondary">
                Link Chrome Extension
              </Link>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary">
              Sign in or Sign up
            </Link>
          )}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Privacy &amp; Trust</h2>
        <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
          <li>DOM scraping and autofill stay 100% local in your Chrome extension.</li>
          <li>Sync calls run from the extension background service worker, never from job pages.</li>
          <li>We never sell or share your application history or resume data.</li>
        </ul>
      </div>
    </main>
  );
}
