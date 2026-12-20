import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LEARNED_LENGTH,
  buildFingerprint,
  confirmEntry,
  editEntry,
  findLearnedValue,
  matchStrength,
  shouldCapture,
  upsertLearned,
} from '../src/core/learned.js';

const linkedin = buildFingerprint({ label: 'LinkedIn URL *', name: 'job[linkedin]', tag: 'input' });

test('same label matches across punctuation, casing, and required markers', () => {
  const other = buildFingerprint({ label: 'linkedin url', name: 'q_123', tag: 'input' });
  assert.equal(matchStrength({ ...linkedin }, other), 2);
});

test('a saved Introduction answer matches a "Tell me about yourself" question once confirmed', () => {
  const saved = upsertLearned([], {
    fingerprint: buildFingerprint({ label: 'Introduction', tag: 'textarea' }),
    value: 'I am a product manager with 5 years of experience.',
    label: 'Introduction',
    site: 'greenhouse.io',
    id: 'intro-1',
    now: 1,
  }).list;
  const question = buildFingerprint({ label: 'Tell me about yourself', tag: 'textarea' });
  assert.equal(findLearnedValue(saved, question), null, 'unconfirmed entries never auto-fill');
  const hit = findLearnedValue(confirmEntry(saved, 'intro-1', 2), question);
  assert.equal(hit?.id, 'intro-1');
  assert.equal(matchStrength(saved[0], buildFingerprint({ label: 'Why do you want to work here?', tag: 'textarea' })), 0);
});

test('an exact label still outranks an intent-only match', () => {
  const exact = { kind: 'textarea', labelKey: 'tell me about yourself', contextKey: '', nameKey: '' };
  const intent = { kind: 'textarea', labelKey: 'introduction', contextKey: '', nameKey: '' };
  const fingerprint = buildFingerprint({ label: 'Tell me about yourself', tag: 'textarea' });
  assert.equal(matchStrength(exact, fingerprint), 2);
  assert.equal(matchStrength(intent, fingerprint), 1);
});

test('field name is only used when neither side has a label', () => {
  const named = buildFingerprint({ label: '', name: 'job[answers][3][text_value]', tag: 'textarea' });
  const sameName = buildFingerprint({ label: '', name: 'job[answers][7][text_value]', tag: 'textarea' });
  assert.equal(matchStrength({ ...named }, sameName), 1);
  assert.equal(matchStrength({ ...named }, linkedin), 0);
});

test('a textarea answer never fills a single-line input', () => {
  const essay = buildFingerprint({ label: 'LinkedIn URL', tag: 'textarea' });
  assert.equal(matchStrength({ ...linkedin }, essay), 0);
});

test('captures blank fields the user fills and user overwrites of extension values only', () => {
  const base = { decisionKind: null };
  assert.equal(shouldCapture({ ...base, before: '', after: 'https://linkedin.com/in/me' }), true);
  assert.equal(shouldCapture({ ...base, before: 'old@mail.com', after: 'new@mail.com', filledValue: 'old@mail.com' }), true);
  assert.equal(shouldCapture({ ...base, before: 'typed', after: 'typed more' }), false);
  assert.equal(shouldCapture({ ...base, before: null, after: 'x' }), false);
  assert.equal(shouldCapture({ ...base, before: '', after: 'x', decisionKind: 'skip' }), false);
  assert.equal(shouldCapture({ ...base, before: '', after: 'x'.repeat(5000) }), false);
});

test('a correction is stored unconfirmed and only confirmed entries are suggested', () => {
  const first = upsertLearned([], { fingerprint: linkedin, value: 'https://old', label: 'LinkedIn URL', site: 'a.com', id: '1', now: 1 });
  const confirmed = first.list.map((entry) => ({ ...entry, confirmed: true }));
  assert.ok(findLearnedValue(confirmed, buildFingerprint({ label: 'LinkedIn URL' })));
  assert.equal(findLearnedValue(first.list, buildFingerprint({ label: 'LinkedIn URL' })), null);

  const corrected = upsertLearned(confirmed, { fingerprint: linkedin, value: 'https://new', label: 'LinkedIn URL', site: 'b.com', id: '2', now: 2 });
  assert.equal(corrected.list.length, 1);
  assert.equal(corrected.entry.value, 'https://new');
  assert.equal(corrected.entry.confirmed, false);
  assert.deepEqual(corrected.entry.sites, ['a.com', 'b.com']);
});

test('repeating the same answer on another form raises confidence without duplicating', () => {
  const first = upsertLearned([], { fingerprint: linkedin, value: 'https://me', label: 'LinkedIn URL', site: 'a.com', id: '1', now: 1 });
  const again = upsertLearned(first.list, { fingerprint: linkedin, value: 'https://me', label: 'LinkedIn URL', site: 'a.com', id: '2', now: 2 });
  assert.equal(again.list.length, 1);
  assert.equal(again.entry.seenCount, 2);
  assert.ok(again.entry.confidence > first.entry.confidence);
});

test('editing a learned answer confirms it and rejects empty or oversized values', () => {
  const added = upsertLearned([], { fingerprint: linkedin, value: 'https://old', label: 'LinkedIn URL', site: 'a.com', id: '1', now: 1 });
  const edited = editEntry(added.list, '1', '  https://me  ', 2);
  assert.equal(edited[0].value, 'https://me');
  assert.equal(edited[0].confirmed, true);
  assert.ok(findLearnedValue(edited, buildFingerprint({ label: 'LinkedIn URL' })));
  assert.throws(() => editEntry(added.list, '1', '   ', 2), /cannot be empty/);
  assert.throws(() => editEntry(added.list, '1', 'x'.repeat(MAX_LEARNED_LENGTH + 1), 2), /at most/);
});

test('confirming an entry makes it usable for autofill', () => {
  const added = upsertLearned([], { fingerprint: linkedin, value: 'https://me', label: 'LinkedIn URL', site: 'a.com', id: '1', now: 1 });
  assert.equal(findLearnedValue(added.list, buildFingerprint({ label: 'LinkedIn URL' })), null);
  const confirmed = confirmEntry(added.list, '1', 2);
  assert.equal(findLearnedValue(confirmed, buildFingerprint({ label: 'LinkedIn URL' })).value, 'https://me');
});
