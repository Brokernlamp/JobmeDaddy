import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAddSectionButton } from '../src/core/repeatable-sections.js';

test('classifyAddSectionButton identifies safe add-experience and add-education buttons', () => {
  assert.equal(classifyAddSectionButton('Add Experience'), 'experience');
  assert.equal(classifyAddSectionButton('+ Add Work Experience'), 'experience');
  assert.equal(classifyAddSectionButton('Add Another Education'), 'education');
  assert.equal(classifyAddSectionButton('Add Another'), 'generic');
});

test('classifyAddSectionButton never matches submit, apply, next, or delete buttons', () => {
  assert.equal(classifyAddSectionButton('Submit Application'), null);
  assert.equal(classifyAddSectionButton('Apply Now'), null);
  assert.equal(classifyAddSectionButton('Save and Continue'), null);
  assert.equal(classifyAddSectionButton('Next'), null);
  assert.equal(classifyAddSectionButton('Delete Experience'), null);
});
