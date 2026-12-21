import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutofillAnswerPrompt,
  buildAutofillBatchPrompt,
  normalizeAutofillCacheKey,
  parseAutofillAnswer,
  parseAutofillBatchAnswer,
} from '../src/core/autofill-ai.js';

test('autofill AI prompt uses profile and forbids fabricated sensitive answers', () => {
  const prompt = buildAutofillAnswerPrompt({
    profile: {
      contact: { fullName: 'Ada Lovelace', email: 'ada@example.com', location: 'London' },
      experience: [{ title: 'Engineer', company: 'Analytical Co' }],
      education: [{ degree: 'BSc', school: 'UCL' }],
      skills: ['JavaScript', 'Python'],
    },
    job: { title: 'Software Engineer', company: 'Acme' },
    field: { label: 'Full name', type: 'text' },
  });
  assert.match(prompt, /Ada Lovelace/);
  assert.match(prompt, /Never invent/);
  assert.match(prompt, /Never answer demographic/);
  assert.match(prompt, /Full name/);
});

test('autofill AI parser accepts JSON and rejects missing answers', () => {
  assert.equal(parseAutofillAnswer('{"answer":"Ada Lovelace"}'), 'Ada Lovelace');
  assert.equal(parseAutofillAnswer('{"answer":""}'), '');
  assert.equal(parseAutofillAnswer('plain text'), '');
});

test('batch prompt includes multiple fields in a compact response shape', () => {
  const prompt = buildAutofillBatchPrompt({
    profile: { contact: { fullName: 'Ada Lovelace', email: 'ada@example.com' }, skills: ['JavaScript'] },
    job: { title: 'Engineer', company: 'Acme' },
    fields: [
      { id: 'field-1', label: 'Full name', options: [] },
      { id: 'field-2', label: 'Country', options: ['India', 'United States'] },
    ],
  });
  assert.match(prompt, /field-1/);
  assert.match(prompt, /field-2/);
  assert.match(prompt, /India \| United States/);
  assert.match(prompt, /never answer demographic/i);
});

test('batch parser maps only IDs with answers', () => {
  assert.deepEqual(
    parseAutofillBatchAnswer('{"answers":[{"id":"field-1","answer":"Ada Lovelace"},{"id":"field-2","answer":""},{"id":"field-3","answer":"India"}]}'),
    { 'field-1': 'Ada Lovelace', 'field-3': 'India' },
  );
  assert.deepEqual(parseAutofillBatchAnswer('plain text'), {});
});

test('autofill cache key changes with options and normalizes labels', () => {
  assert.equal(
    normalizeAutofillCacheKey({ label: 'Current Country', name: 'country', options: ['India', 'USA'] }),
    normalizeAutofillCacheKey({ label: 'current   country', name: 'country', options: ['India', 'USA'] }),
  );
  assert.notEqual(
    normalizeAutofillCacheKey({ label: 'Country', options: ['India', 'USA'] }),
    normalizeAutofillCacheKey({ label: 'Country', options: ['Canada', 'USA'] }),
  );
});
