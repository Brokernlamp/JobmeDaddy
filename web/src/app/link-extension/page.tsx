'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function LinkExtensionPage() {
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const extensionId = process.env.NEXT_PUBLIC_EXTENSION_ID;

  async function generateCode() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/extension/link', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate linking code');
      setCode(data.code);
      setExpiresAt(data.expiresAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate code');
    } finally {
      setLoading(false);
    }
  }

  const deepLink =
    code && extensionId
      ? `chrome-extension://${extensionId}/link.html?code=${encodeURIComponent(code)}&origin=${encodeURIComponent(
          typeof window !== 'undefined' ? window.location.origin : '',
        )}`
      : null;

  return (
    <main className="container" style={{ maxWidth: 560 }}>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Link Chrome Extension</h1>
        <p className="muted">
          Generate a one-time linking code (valid for 5 minutes) and paste it into the JobMeDaddy
          extension&apos;s Link page, or use the direct extension link if configured.
        </p>

        <button type="button" className="btn btn-primary" onClick={generateCode} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Linking Code'}
        </button>

        {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}

        {code && (
          <div style={{ marginTop: '1.25rem', padding: '1rem', background: '#f1f5f9', borderRadius: 8 }}>
            <div className="muted">One-time linking code</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '0.1em', margin: '0.25rem 0' }}>
              {code}
            </div>
            {expiresAt && (
              <div className="muted">Expires at {new Date(expiresAt).toLocaleTimeString()}</div>
            )}
            {deepLink && (
              <a href={deepLink} className="btn btn-secondary" style={{ marginTop: '0.75rem' }}>
                Open in Extension
              </a>
            )}
          </div>
        )}

        <div style={{ marginTop: '1.25rem' }}>
          <Link href="/dashboard" className="btn btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
