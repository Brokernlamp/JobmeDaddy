import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  signExtensionAccessToken,
} from '@/lib/auth/extension-token';

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { refreshToken?: string } | null;
  const refreshToken = body?.refreshToken?.trim();
  if (!refreshToken) {
    return NextResponse.json({ error: 'Missing refreshToken' }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const refreshHash = hashOpaqueToken(refreshToken);

  const { data: session } = await admin
    .from('extension_sessions')
    .select('id, user_id, revoked_at')
    .eq('refresh_token_hash', refreshHash)
    .maybeSingle();

  if (!session || session.revoked_at) {
    return NextResponse.json({ error: 'Session revoked or invalid' }, { status: 401 });
  }

  const nextRefreshToken = generateOpaqueToken(32);
  const nextRefreshHash = hashOpaqueToken(nextRefreshToken);
  const nowIso = new Date().toISOString();

  const { error: rotateErr } = await admin
    .from('extension_sessions')
    .update({ refresh_token_hash: nextRefreshHash, last_used_at: nowIso })
    .eq('id', session.id);

  if (rotateErr) {
    return NextResponse.json({ error: 'Could not rotate session' }, { status: 500 });
  }

  const { token: accessToken, expiresAt } = signExtensionAccessToken(session.user_id, session.id);

  return NextResponse.json({
    accessToken,
    refreshToken: nextRefreshToken,
    expiresAt,
  });
}
