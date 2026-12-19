import { NextRequest } from 'next/server';
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server';
import { verifyExtensionAccessToken } from '@/lib/auth/extension-token';

export interface AuthContext {
  userId: string;
  extensionSessionId: string | null;
}

export async function resolveAuthContext(req: NextRequest): Promise<AuthContext | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifyExtensionAccessToken(token);
    if (!payload) return null;

    const admin = createAdminSupabase();
    const { data: session } = await admin
      .from('extension_sessions')
      .select('id, revoked_at')
      .eq('id', payload.sid)
      .eq('user_id', payload.sub)
      .maybeSingle();

    if (!session || session.revoked_at) return null;
    return { userId: payload.sub, extensionSessionId: payload.sid };
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return { userId: user.id, extensionSessionId: null };
}
