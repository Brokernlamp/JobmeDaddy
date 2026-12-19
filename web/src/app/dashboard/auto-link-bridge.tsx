'use client';

import { useEffect } from 'react';

export function AutoLinkBridge() {
  useEffect(() => {
    let cancelled = false;

    async function tryAutoLink() {
      try {
        const res = await fetch('/api/extension/link', { method: 'POST' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { code?: string };
        if (data?.code && !cancelled) {
          window.postMessage(
            {
              type: 'JOBMEDADDY_AUTO_LINK',
              code: data.code,
              origin: window.location.origin,
            },
            window.location.origin,
          );
        }
      } catch {
        // Ignore when offline or extension not installed.
      }
    }

    const timer = setTimeout(tryAutoLink, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return null;
}
