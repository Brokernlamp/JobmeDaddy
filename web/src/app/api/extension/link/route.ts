import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import {
  generateLinkCode,
  hashOpaqueToken,
  LINK_CODE_TTL_SECONDS,
  normalizeLinkCode,
} from '@/lib/auth/extension-token';

export async function POST() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const code = generateLinkCode();
  const codeHash = hashOpaqueToken(normalizeLinkCode(code));
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_SECONDS * 1000).toISOString();

  const { error } = await supabase.from('extension_link_codes').insert({
    user_id: user.id,
    code_hash: codeHash,
    expires_at: expiresAt,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ code, expiresAt });
}
