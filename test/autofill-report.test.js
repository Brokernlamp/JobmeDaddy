import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFailed,
  addNeedsReview,
  addSkipped,
  addSuccess,
  createAutofillReport,
  initializeTodo,
  mergeAutofillReports,
  setTodoStatus,
} from '../src/core/autofill-report.js';

test('autofill report distinguishes success, failure, skipped and review', () => {
  const report = createAutofillReport();
  addSuccess(report, 'Full name');
  addFailed(report, 'Country', 'No matching option available');
  addSkipped(report, 'Gender', 'demographic question');
  addNeedsReview(report, 'University', 'Not in the profile');

  assert.deepEqual(report.filled, ['Full name']);
  assert.equal(report.success[0].status, 'SUCCESS');
  assert.equal(report.failed[0].status, 'FAILED');
  assert.equal(report.skipped[0].reason, 'demographic question');
  assert.equal(report.needsReview[0].status, 'NEEDS_REVIEW');
});

test('merged reports keep learned ids unique', () => {
  const first = createAutofillReport();
  first.learnedIds.push('answer-1');
  first.aiErrors.push('Gemini quota reached.');
  const second = createAutofillReport();
  second.learnedIds.push('answer-1', 'answer-2');
  second.aiErrors.push('Gemini quota reached.', 'Check the API key.');
  const merged = mergeAutofillReports([first, second]);
  assert.deepEqual(merged.learnedIds, ['answer-1', 'answer-2']);
  assert.deepEqual(merged.aiErrors, ['Gemini quota reached.', 'Check the API key.']);
});

test('todo items move from pending to success or review', () => {
  const report = createAutofillReport();
  initializeTodo(report, [
    { label: 'Full name', type: 'text' },
    { label: 'Country', type: 'dropdown' },
  ]);
  setTodoStatus(report, 'Full name', 'filling');
  addSuccess(report, 'Full name');
  addNeedsReview(report, 'Country', 'No profile value');

  assert.equal(report.todo[0].status, 'success');
  assert.equal(report.todo[1].status, 'needs_review');
  assert.equal(report.todo[1].reason, 'No profile value');
});

test('todo initialization preserves scan-time filled and skipped statuses', () => {
  const report = createAutofillReport();
  initializeTodo(report, [
    { label: 'First name', type: 'text', status: 'success' },
    { label: 'Gender', type: 'dropdown', status: 'skipped', reason: 'demographic question' },
    { label: 'Country', type: 'dropdown', status: 'pending' },
  ]);
  assert.deepEqual(report.todo.map((item) => item.status), ['success', 'skipped', 'pending']);
  assert.equal(report.todo[1].reason, 'demographic question');
});
