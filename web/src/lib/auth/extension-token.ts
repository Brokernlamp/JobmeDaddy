import { createHmac, randomBytes, createHash, timingSafeEqual } from 'node:crypto';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const LINK_CODE_TTL_SECONDS = 5 * 60; // 5 minutes

export interface ExtensionTokenPayload {
  sub: string; // user_id
  sid: string; // extension_sessions.id
  iat: number;
  exp: number;
}

function getSecret(): string {
  const secret = process.env.EXTENSION_TOKEN_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('EXTENSION_TOKEN_SECRET must be configured (at least 16 chars)');
  }
  return secret;
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Human-friendly 8-character uppercase linking code (e.g. ABCD-EFGH). */
export function generateLinkCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += alphabet[buf[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeLinkCode(code: string): string {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function signExtensionAccessToken(
  userId: string,
  sessionId: string,
  nowMs = Date.now(),
  secretOverride?: string,
): { token: string; expiresAt: string } {
  const secret = secretOverride ?? getSecret();
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ACCESS_TOKEN_TTL_SECONDS;
  const payload: ExtensionTokenPayload = { sub: userId, sid: sessionId, iat, exp };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return {
    token: `${body}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyExtensionAccessToken(
  token: string,
  nowMs = Date.now(),
  secretOverride?: string,
): ExtensionTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  const secret = secretOverride ?? getSecret();
  const expectedSig = createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ExtensionTokenPayload;
    if (!parsed.sub || !parsed.sid || typeof parsed.exp !== 'number') return null;
    if (Math.floor(nowMs / 1000) >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
