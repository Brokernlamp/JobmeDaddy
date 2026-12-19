import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSyncStatus,
  fromSyncApplication,
  fromSyncLearned,
  fromSyncOutreach,
  mergeByClientId,
  toSyncApplication,
  toSyncLearned,
  toSyncOutreach,
  toSyncResume,
} from '../src/core/sync.js';

test('mergeByClientId keeps newer records by updatedAt', () => {
  const local = [
    { clientId: '1', updatedAt: 100, status: 'applied' },
    { clientId: '2', updatedAt: 300, status: 'interview' },
  ];
  const remote = [
    { clientId: '1', updatedAt: 200, status: 'rejected' },
    { clientId: '2', updatedAt: 150, status: 'applied' },
  ];
  const merged = mergeByClientId(local, remote);
  assert.equal(merged[0].clientId, '2');
  assert.equal(merged[0].status, 'interview');
  assert.equal(merged[1].clientId, '1');
  assert.equal(merged[1].status, 'rejected');
});

test('toSyncApplication and fromSyncApplication round-trip', () => {
  const app = {
    id: 'app-1',
    url: 'https://boards.greenhouse.io/acme/jobs/123',
    title: 'Backend Engineer',
    company: 'Acme',
    source: 'greenhouse',
    score: 84,
    label: 'Strong match',
    status: 'applied',
    appliedAt: 1000,
    updatedAt: 2000,
  };
  const roundTripped = fromSyncApplication(toSyncApplication(app));
  assert.deepEqual(roundTripped, app);
});

test('toSyncLearned and fromSyncLearned round-trip', () => {
  const entry = {
    id: 'learn-1',
    labelKey: 'linkedin url',
    nameKey: 'linkedin',
    contextKey: 'abc',
    kind: 'text',
    label: 'LinkedIn URL',
    value: 'https://linkedin.com/in/example',
    site: 'greenhouse',
    confirmed: true,
    confidence: 2,
    lastUsedAt: 1000,
    updatedAt: 2000,
  };
  const roundTripped = fromSyncLearned(toSyncLearned(entry));
  assert.deepEqual(roundTripped, entry);
});

test('toSyncResume returns empty array when profile is missing', () => {
  assert.deepEqual(toSyncResume(null, null), []);
  const res = toSyncResume({ name: 'Ada', skills: ['Go'] }, { name: 'ada.pdf', type: 'application/pdf' });
  assert.equal(res.length, 1);
  assert.equal(res[0].clientId, 'default');
  assert.equal(res[0].rawFileName, 'ada.pdf');
});

test('formatSyncStatus formats unlinked, syncing, offline, and relative times', () => {
  const now = 1_000_000;
  assert.equal(formatSyncStatus({ linked: false }, now), 'Not linked');
  assert.equal(formatSyncStatus({ linked: true, syncing: true }, now), 'Syncing...');
  assert.equal(formatSyncStatus({ linked: true, offline: true }, now), 'Offline, will sync');
  assert.equal(formatSyncStatus({ linked: true, lastSyncedAt: now - 10_000 }, now), 'Synced just now');
  assert.equal(formatSyncStatus({ linked: true, lastSyncedAt: now - 180_000 }, now), 'Synced 3m ago');
});

test('toSyncOutreach and fromSyncOutreach round-trip', () => {
  const log = {
    id: 'out-1',
    channel: 'email',
    recipient: 'hr@acme.io',
    recipientName: 'Acme HR',
    roleTitle: 'Backend Engineer',
    postUrl: 'https://linkedin.com/posts/1',
    subject: 'Application',
    messageBody: 'Hi!',
    matchScore: 82,
    status: 'sent',
    sentAt: 1000,
    updatedAt: 2000,
  };
  assert.deepEqual(fromSyncOutreach(toSyncOutreach(log)), log);
});
