import { test } from 'node:test';
import assert from 'node:assert/strict';

// In-memory chrome.storage.local that yields between reads and writes, like the real async API.
function installFakeStorage() {
  let data = {};
  globalThis.chrome = {
    storage: {
      local: {
        get: async (key) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          return { [key]: data[key] };
        },
        set: async (values) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          data = { ...data, ...values };
        },
      },
    },
  };
}

test('concurrent captures on one page are all kept', async () => {
  installFakeStorage();
  const { recordLearnedValue, getLearnedFields } = await import('../src/shared/learned-store.js');
  const fields = [
    { label: 'LinkedIn URL', value: 'https://linkedin.com/in/me' },
    { label: 'Why this company', value: 'I like the product.' },
    { label: 'Portfolio', value: 'https://me.dev' },
  ];
  await Promise.all(fields.map(({ label, value }) => recordLearnedValue({
    fingerprint: { labelKey: label.toLowerCase(), nameKey: '', contextKey: '', kind: 'text' },
    value,
    label,
    site: 'boards.greenhouse.io',
  })));
  const stored = await getLearnedFields();
  assert.deepEqual(stored.map((entry) => entry.label).sort(), ['LinkedIn URL', 'Portfolio', 'Why this company']);
});
