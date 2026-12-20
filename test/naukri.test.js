import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNaukriAppliedSuccess,
  isNaukriApplyButtonText,
  isNaukriApplyError,
  isNaukriDrawerCandidate,
  isNaukriExternalApplyText,
  isNaukriHost,
  shouldCollapseForDrawer,
} from '../src/core/naukri.js';

test('isNaukriHost matches naukri.com and subdomains only', () => {
  assert.equal(isNaukriHost('www.naukri.com'), true);
  assert.equal(isNaukriHost('naukri.com'), true);
  assert.equal(isNaukriHost('greenhouse.io'), false);
});

test('isNaukriApplyButtonText and isNaukriExternalApplyText identify apply buttons', () => {
  assert.equal(isNaukriApplyButtonText('Apply'), true);
  assert.equal(isNaukriApplyButtonText('Apply on company site'), true);
  assert.equal(isNaukriExternalApplyText('Apply on company website'), true);
  assert.equal(isNaukriExternalApplyText('Apply'), false);
  assert.equal(isNaukriApplyButtonText('Save'), false);
});

test('isNaukriApplyError detects incomplete-info rejection toast', () => {
  const msg =
    'Oops! Your application was not accepted due to incomplete information. Please answer all mandatory questions when reapplying.';
  assert.equal(isNaukriApplyError(msg), true);
  assert.equal(isNaukriAppliedSuccess(msg), false);
});

test('isNaukriAppliedSuccess detects applied confirmation without false positives on errors', () => {
  assert.equal(isNaukriAppliedSuccess('You have successfully applied to Backend Engineer'), true);
  assert.equal(isNaukriAppliedSuccess('Applied'), true);
  assert.equal(isNaukriAppliedSuccess('Apply'), false);
});

test('shouldCollapseForDrawer collapses only when a drawer newly opens during an apply flow', () => {
  assert.equal(shouldCollapseForDrawer({ drawerVisible: true, drawerWasVisible: false, applyFlowActive: true }), true);
  // Already-open drawer (for example Naukri's chat widget on page load) must not close a user-opened panel.
  assert.equal(shouldCollapseForDrawer({ drawerVisible: true, drawerWasVisible: true, applyFlowActive: true }), false);
  assert.equal(shouldCollapseForDrawer({ drawerVisible: true, drawerWasVisible: false, applyFlowActive: false }), false);
  assert.equal(shouldCollapseForDrawer({ drawerVisible: false, drawerWasVisible: true, applyFlowActive: true }), false);
});

test('isNaukriDrawerCandidate requires right-docked interactive drawer', () => {
  assert.equal(
    isNaukriDrawerCandidate({
      className: 'chatbot_DrawerContentWrapper',
      hasInteractiveControl: true,
      isRightDocked: true,
    }),
    true,
  );
  assert.equal(
    isNaukriDrawerCandidate({
      className: 'chatbot_DrawerContentWrapper',
      hasInteractiveControl: true,
      isRightDocked: false,
    }),
    false,
  );
});
