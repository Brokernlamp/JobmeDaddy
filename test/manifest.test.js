import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const manifest = JSON.parse(
  await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'),
);

test('manifest grants generic HTTPS access for unlisted application sites', () => {
  assert.ok(manifest.host_permissions.includes('https://*/*'));
});
