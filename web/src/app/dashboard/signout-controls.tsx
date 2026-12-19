'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function SignOutControls() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleSignOut(everywhere: boolean) {
    setBusy(true);
    try {
      if (everywhere) {
        await fetch('/api/extension/signout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ everywhere: true }),
        });
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => handleSignOut(false)}>
        Sign out (this browser)
      </button>
      <button type="button" className="btn btn-danger" disabled={busy} onClick={() => handleSignOut(true)}>
        Sign out everywhere
      </button>
    </div>
  );
}
