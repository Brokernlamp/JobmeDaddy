import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandHistory, markApplied, removeApplication, selectionRate, setStatus } from '../src/core/selection.js';

const app = (id, status, label = 'Good match') => ({ id, url: `https://x.test/${id}`, status, label });

test('no applications gives a null rate, not 0%', () => {
  const stats = selectionRate([]);
  assert.equal(stats.rate, null);
  assert.equal(stats.decided, 0);
});

test('pending applications are not counted as rejections', () => {
  const stats = selectionRate([app(1, 'applied'), app(2, 'applied'), app(3, 'interview')]);
  assert.equal(stats.pending, 2);
  assert.equal(stats.decided, 1);
  assert.equal(stats.rate, 100);
});

test('rate counts interview and offer as selected, and rejected or no response as not', () => {
  const stats = selectionRate([
    app(1, 'interview'), app(2, 'offer'), app(3, 'rejected'), app(4, 'no_response'),
  ]);
  assert.equal(stats.selected, 2);
  assert.equal(stats.rate, 50);
});

test('band rates separate high-match and low-match applications', () => {
  const apps = [
    app(1, 'interview', 'Strong match'),
    app(2, 'rejected', 'Strong match'),
    app(3, 'rejected', 'Weak match'),
    app(4, 'applied', 'Weak match'),
  ];
  const bands = Object.fromEntries(selectionRate(apps).bands.map((band) => [band.label, band]));
  assert.deepEqual(bands['Strong match'], { label: 'Strong match', decided: 2, selected: 1, rate: 50 });
  assert.equal(bands['Weak match'].rate, 0);
  assert.equal(bands['Good match'].rate, null);
});

test('band history gives no rate until the minimum sample is reached', () => {
  const apps = [app(1, 'interview', 'Good match'), app(2, 'rejected', 'Good match')];
  const history = bandHistory(70, apps);
  assert.equal(history.enough, false);
  assert.equal(history.rate, null);
  assert.equal(history.decided, 2);
});

test('band history rate is over the decided applications in that band', () => {
  const apps = [app(1, 'interview', 'Good match'), app(2, 'offer', 'Good match'), app(3, 'rejected', 'Good match')];
  const history = bandHistory(65, apps);
  assert.equal(history.enough, true);
  assert.equal(history.rate, 67);
});

test('unscored jobs have no band history', () => {
  const history = bandHistory(null, [app(1, 'offer', null)]);
  assert.equal(history.label, null);
  assert.equal(history.rate, null);
});

test('marking the same URL twice keeps one entry', () => {
  const job = { url: 'https://naukri.com/job/1', title: 'Engineer', company: 'Acme', source: 'naukri' };
  const first = markApplied([], job, { id: 'a', now: 1, score: 72, label: 'Good match' });
  const second = markApplied(first.list, job, { id: 'b', now: 2, score: 72, label: 'Good match' });
  assert.equal(second.created, false);
  assert.equal(second.list.length, 1);
  assert.equal(second.entry.id, 'a');
});

test('status updates and removal only touch the matching entry', () => {
  const list = [app(1, 'applied'), app(2, 'applied')];
  const updated = setStatus(list, 2, 'offer', 5);
  assert.equal(updated[0].status, 'applied');
  assert.equal(updated[1].status, 'offer');
  assert.equal(removeApplication(updated, 1).length, 1);
  assert.throws(() => setStatus(list, 1, 'hired', 5), /Unknown application status/);
});
