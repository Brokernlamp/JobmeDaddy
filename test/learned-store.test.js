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

test('cross-frame captures route through the background runtime instead of direct storage', async () => {
  let received = null;
  globalThis.document = {};
  globalThis.chrome = {
    runtime: {
      sendMessage: async (message) => {
        received = message;
        return { entry: { id: 'learned-1', value: message.value } };
      },
    },
  };
  const { recordLearnedValue } = await import('../src/shared/learned-store.js');
  const entry = await recordLearnedValue({
    fingerprint: { labelKey: 'country', nameKey: 'country', contextKey: '', kind: 'text' },
    value: 'India',
    label: 'Country',
    site: 'smartapply.indeed.com',
  });
  assert.equal(received.type, 'RECORD_LEARNED_FIELD');
  assert.equal(received.value, 'India');
  assert.equal(entry.id, 'learned-1');
  delete globalThis.document;
  delete globalThis.chrome;
});

test('markLearnedUsed tolerates an undefined or empty id list', async () => {
  globalThis.chrome = {};
  const { markLearnedUsed } = await import('../src/shared/learned-store.js');
  await assert.doesNotReject(markLearnedUsed(undefined));
  await assert.doesNotReject(markLearnedUsed([]));
  delete globalThis.chrome;
});
