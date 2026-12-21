import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAutofillAnswerPrompt, parseAutofillAnswer } from '../src/core/autofill-ai.js';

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
