import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/server';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  normalizeLinkCode,
  signExtensionAccessToken,
} from '@/lib/auth/extension-token';

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { code?: string; deviceLabel?: string } | null;
  const normalized = normalizeLinkCode(body?.code || '');
  if (!normalized || normalized.length < 6) {
    return NextResponse.json({ error: 'Invalid linking code' }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const codeHash = hashOpaqueToken(normalized);
  const nowIso = new Date().toISOString();

  const { data: linkRow, error: findErr } = await admin
    .from('extension_link_codes')
    .select('id, user_id, expires_at, used_at')
    .eq('code_hash', codeHash)
    .maybeSingle();

  if (findErr || !linkRow) {
    return NextResponse.json({ error: 'Linking code not found' }, { status: 401 });
  }
  if (linkRow.used_at || linkRow.expires_at <= nowIso) {
    return NextResponse.json({ error: 'Linking code expired or already used' }, { status: 401 });
  }

  const { error: markErr } = await admin
    .from('extension_link_codes')
    .update({ used_at: nowIso })
    .eq('id', linkRow.id)
    .is('used_at', null);

  if (markErr) {
    return NextResponse.json({ error: 'Could not consume linking code' }, { status: 409 });
  }

  const refreshToken = generateOpaqueToken(32);
  const refreshHash = hashOpaqueToken(refreshToken);
  const deviceLabel = (body?.deviceLabel || 'Chrome Extension').slice(0, 80);

  const { data: session, error: sessErr } = await admin
    .from('extension_sessions')
    .insert({
      user_id: linkRow.user_id,
      refresh_token_hash: refreshHash,
      device_label: deviceLabel,
    })
    .select('id, user_id')
    .single();

  if (sessErr || !session) {
    return NextResponse.json({ error: 'Could not create extension session' }, { status: 500 });
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('id, email, plan, llm_opt_in')
    .eq('id', linkRow.user_id)
    .maybeSingle();

  const { token: accessToken, expiresAt } = signExtensionAccessToken(linkRow.user_id, session.id);

  return NextResponse.json({
    accessToken,
    refreshToken,
    expiresAt,
    user: profile ?? { id: linkRow.user_id, email: '', plan: 'free', llm_opt_in: false },
  });
}
