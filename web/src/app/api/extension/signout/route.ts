import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import { resolveAuthContext } from '@/lib/auth/resolve-user';

export async function POST(req: NextRequest) {
  const auth = await resolveAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { everywhere?: boolean } | null;
  const everywhere = Boolean(body?.everywhere);
  const admin = createAdminSupabase();
  const nowIso = new Date().toISOString();

  if (everywhere || !auth.extensionSessionId) {
    await admin
      .from('extension_sessions')
      .update({ revoked_at: nowIso })
      .eq('user_id', auth.userId)
      .is('revoked_at', null);

    if (everywhere) {
      await admin.auth.admin.signOut(auth.userId, 'global').catch(() => {});
    }
  } else {
    await admin
      .from('extension_sessions')
      .update({ revoked_at: nowIso })
      .eq('id', auth.extensionSessionId)
      .eq('user_id', auth.userId);
  }

  return NextResponse.json({ ok: true, everywhere });
}
