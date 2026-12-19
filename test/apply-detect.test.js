import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplyConfirmationText, isGenericApplyButtonText } from '../src/core/apply-detect.js';

test('isGenericApplyButtonText matches common apply and submit buttons', () => {
  assert.equal(isGenericApplyButtonText('Submit application'), true);
  assert.equal(isGenericApplyButtonText('Easy Apply'), true);
  assert.equal(isGenericApplyButtonText('Apply now'), true);
  assert.equal(isGenericApplyButtonText('Save draft'), false);
});

test('isApplyConfirmationText detects confirmation and ignores error messages', () => {
  assert.equal(isApplyConfirmationText('Thank you for applying to Acme!'), true);
  assert.equal(isApplyConfirmationText('Application submitted'), true);
  assert.equal(isApplyConfirmationText('Application not accepted: please fix the errors'), false);
});
