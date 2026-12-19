import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLinkCode,
  normalizeLinkCode,
  signExtensionAccessToken,
  verifyExtensionAccessToken,
} from './extension-token.ts';

const SECRET = '0123456789abcdef0123456789abcdef';

test('signExtensionAccessToken and verifyExtensionAccessToken round-trip', () => {
  const now = 1_700_000_000_000;
  const { token } = signExtensionAccessToken('user-1', 'sess-1', now, SECRET);
  const payload = verifyExtensionAccessToken(token, now + 60_000, SECRET);
  assert.equal(payload?.sub, 'user-1');
  assert.equal(payload?.sid, 'sess-1');
});

test('verifyExtensionAccessToken rejects expired and tampered tokens', () => {
  const now = 1_700_000_000_000;
  const { token } = signExtensionAccessToken('user-1', 'sess-1', now, SECRET);
  assert.equal(verifyExtensionAccessToken(token, now + 20 * 60 * 1000, SECRET), null);
  assert.equal(verifyExtensionAccessToken(`${token}x`, now + 1000, SECRET), null);
});

test('generateLinkCode produces 8 normalized alphanumeric characters', () => {
  const code = generateLinkCode();
  assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(normalizeLinkCode(code).length, 8);
});
