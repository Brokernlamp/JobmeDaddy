import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeNextButtonText } from '../src/content/dom-fill.js';

test('pagination recognizes safe Next and Continue buttons', () => {
  assert.equal(isSafeNextButtonText('Next'), true);
  assert.equal(isSafeNextButtonText('Continue'), true);
  assert.equal(isSafeNextButtonText('Save and Continue'), true);
  assert.equal(isSafeNextButtonText('Proceed to next section'), true);
});

test('pagination never recognizes submit or apply actions', () => {
  assert.equal(isSafeNextButtonText('Submit application'), false);
  assert.equal(isSafeNextButtonText('Apply now'), false);
  assert.equal(isSafeNextButtonText('Finish'), false);
  assert.equal(isSafeNextButtonText('Complete application'), false);
  assert.equal(isSafeNextButtonText('Submit and continue'), false);
});
