import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNaukriAppliedSuccess,
  isNaukriApplyButtonText,
  isNaukriApplyError,
  isNaukriDrawerCandidate,
  isNaukriExternalApplyText,
  isNaukriHost,
  naukriJobAgeFromUrl,
  naukriExperienceFromUrl,
  naukriUrlWithExperience,
  naukriUrlWithJobAge,
  shouldCollapseForDrawer,
} from '../src/core/naukri.js';

test('naukriExperienceFromUrl reads only whole years from 0 to 30', () => {
  assert.equal(naukriExperienceFromUrl('https://www.naukri.com/sql-jobs?k=sql&experience=0'), '0');
  assert.equal(naukriExperienceFromUrl('https://www.naukri.com/sql-jobs?experience=31'), '');
  assert.equal(naukriExperienceFromUrl('https://www.naukri.com/sql-jobs?experience=2.5'), '');
});

test('naukriUrlWithExperience sets and removes experience and keeps jobAge', () => {
  const base = 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&jobAge=7';
  const set = naukriUrlWithExperience(base, 2);
  assert.equal(set, 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&jobAge=7&experience=2');
  assert.equal(naukriUrlWithExperience(set, 5), 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&jobAge=7&experience=5');
  assert.equal(naukriUrlWithExperience(set, ''), base);
  assert.equal(naukriUrlWithExperience(base, 31), base);
});

test('naukriJobAgeFromUrl reads only the accepted freshness values', () => {
  assert.equal(naukriJobAgeFromUrl('https://www.naukri.com/software-engineer-jobs?k=sql&jobAge=7'), '7');
  assert.equal(naukriJobAgeFromUrl('https://www.naukri.com/software-engineer-jobs?jobAge=5'), '');
  assert.equal(naukriJobAgeFromUrl('https://www.naukri.com/software-engineer-jobs'), '');
});

test('naukriUrlWithJobAge sets, replaces and removes jobAge without touching other parameters', () => {
  const base = 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&l=pune';
  const set = naukriUrlWithJobAge(base, '3');
  assert.equal(set, 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&l=pune&jobAge=3');
  assert.equal(naukriUrlWithJobAge(set, '30'), 'https://www.naukri.com/data-analyst-jobs?k=data%20analyst&l=pune&jobAge=30');
  assert.equal(naukriUrlWithJobAge(set, ''), base);
  assert.equal(naukriUrlWithJobAge(base, '9'), base);
});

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
