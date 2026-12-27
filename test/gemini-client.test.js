import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cacheVerifiedAutofillAnswers,
  deleteAutofillAiCacheEntries,
  planScreenAutofillStep,
  resolveAutofillField,
  resolveAutofillFields,
} from '../src/background/gemini-client.js';
import { normalizeAutofillCacheKey } from '../src/core/autofill-ai.js';

function installMemoryStorage() {
  const previousChrome = globalThis.chrome;
  const data = {};
  globalThis.chrome = {
    storage: {
      local: {
        async get(key) {
          return { [key]: data[key] };
        },
        async set(values) {
          Object.assign(data, values);
        },
      },
    },
  };
  return {
    data,
    restore() {
      if (previousChrome === undefined) delete globalThis.chrome;
      else globalThis.chrome = previousChrome;
    },
  };
}

async function getApiFailure(fetchImpl) {
  const storage = installMemoryStorage();
  const previousFetch = globalThis.fetch;
  storage.data.geminiApiKey = 'test-key';
  globalThis.fetch = fetchImpl;
  try {
    return await resolveAutofillFields({
      fields: [{ id: 'field-1', label: 'University', cacheContext: 'profile-job' }],
    });
  } finally {
    globalThis.fetch = previousFetch;
    storage.restore();
  }
}

test('missing Gemini key returns clear setup guidance for unresolved fields', async () => {
  const storage = installMemoryStorage();
  try {
    const result = await resolveAutofillFields({
      fields: [{ id: 'field-1', label: 'University', cacheContext: 'profile-job' }],
    });
    assert.match(result.error, /Apply > Set API key or in Options/);

    const singleFieldResult = await resolveAutofillField({
      field: { label: 'University' },
    });
    assert.match(singleFieldResult.error, /Apply > Set API key or in Options/);
  } finally {
    storage.restore();
  }
});

test('invalid API keys return actionable guidance without provider jargon', async () => {
  const result = await getApiFailure(async () => ({
    ok: false,
    status: 400,
    async json() {
      return { error: { message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } };
    },
  }));
  assert.match(result.error, /Gemini rejected the API key/);
  assert.match(result.error, /Options/);
  assert.doesNotMatch(result.error, /INVALID_ARGUMENT|API key not valid/);
});

test('quota failures tell the user to check usage and retry later', async () => {
  const result = await getApiFailure(async () => ({
    ok: false,
    status: 429,
    async json() {
      return { error: { message: 'Resource exhausted: quota exceeded.', status: 'RESOURCE_EXHAUSTED' } };
    },
  }));
  assert.match(result.error, /usage limit reached/i);
  assert.match(result.error, /quota/i);
});

test('Gemini server failures tell the user to retry', async () => {
  const result = await getApiFailure(async () => ({
    ok: false,
    status: 503,
    async json() {
      return { error: { message: 'Service unavailable.' } };
    },
  }));
  assert.match(result.error, /temporarily unavailable/i);
  assert.match(result.error, /503/);
});

test('network and timeout failures have separate recovery guidance', async () => {
  const network = await getApiFailure(async () => {
    throw new TypeError('Failed to fetch');
  });
  assert.match(network.error, /internet connection/i);

  const timeout = await getApiFailure(async () => {
    throw new DOMException('The operation was aborted.', 'AbortError');
  });
  assert.match(timeout.error, /timed out/i);
});

test('empty successful responses are reported as AI failures', async () => {
  const result = await getApiFailure(async () => ({
    ok: true,
    status: 200,
    async json() {
      return { candidates: [] };
    },
  }));
  assert.match(result.error, /empty response/i);
});

test('verified AI answers are persisted under their contextual cache key', async () => {
  const storage = installMemoryStorage();
  const field = {
    id: 'field-1',
    label: 'University',
    options: ['University A'],
    cacheContext: 'profile-job',
  };
  try {
    const result = await cacheVerifiedAutofillAnswers([{ field, answer: 'University A' }]);
    const key = normalizeAutofillCacheKey(field);
    assert.equal(result.saved, 1);
    assert.equal(storage.data.autofillAiCache[key].answer, 'University A');
  } finally {
    storage.restore();
  }
});

test('a cached AI answer is deleted when the page rejects it', async () => {
  const storage = installMemoryStorage();
  const field = {
    id: 'field-1',
    label: 'University',
    options: ['University A'],
    cacheContext: 'profile-job',
  };
  const key = normalizeAutofillCacheKey(field);
  storage.data.autofillAiCache = { [key]: { answer: 'University A', updatedAt: Date.now() } };
  try {
    const result = await deleteAutofillAiCacheEntries([field]);
    assert.equal(result.removed, 1);
    assert.equal(storage.data.autofillAiCache[key], undefined);
  } finally {
    storage.restore();
  }
});

test('screen autofill sends the screenshot before the prompt and parses the plan', async () => {
  const storage = installMemoryStorage();
  const previousFetch = globalThis.fetch;
  storage.data.geminiApiKey = 'test-key';
  let body = null;
  globalThis.fetch = async (_url, init) => {
    body = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      async json() {
        return { candidates: [{ content: { parts: [{ text: '{"done":true,"summary":"ok","actions":[{"action":"fill","x":10,"y":20,"value":"Ada"}]}' }] } }] };
      },
    };
  };
  try {
    const plan = await planScreenAutofillStep({
      profile: { contact: { fullName: 'Ada' } },
      job: { title: 'Engineer' },
      step: 1,
      history: [],
      screenshot: 'BASE64DATA',
    });
    const parts = body.contents[0].parts;
    assert.deepEqual(parts[0], { inline_data: { mime_type: 'image/jpeg', data: 'BASE64DATA' } });
    assert.match(parts[1].text, /Return ONLY valid JSON/);
    assert.equal(plan.done, true);
    assert.deepEqual(plan.actions, [{ action: 'fill', x: 10, y: 20, value: 'Ada', label: '' }]);
  } finally {
    globalThis.fetch = previousFetch;
    storage.restore();
  }
});
