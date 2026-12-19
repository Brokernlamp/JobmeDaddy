import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPlaceholderOption, matchOption } from '../src/core/options.js';

const degrees = [
  { text: 'High school diploma', value: 'hs' },
  { text: "Bachelor's Degree", value: 'ba' },
  { text: "Master's Degree", value: 'ma' },
];

test('prefers an exact text match, ignoring case and punctuation', () => {
  assert.equal(matchOption(degrees, "bachelor's degree"), 1);
  assert.equal(matchOption(degrees, 'ma'), 2);
});

test('falls back to a containment match only when the shorter side is long enough', () => {
  assert.equal(matchOption([{ text: 'United States of America', value: 'us' }, { text: 'Canada', value: 'ca' }], 'United States'), 0);
  assert.equal(matchOption([{ text: 'Yes', value: '1' }, { text: 'No', value: '0' }], 'Y'), -1);
});

test('returns -1 when nothing is a safe match', () => {
  assert.equal(matchOption(degrees, 'Doctorate'), -1);
  assert.equal(matchOption(degrees, ''), -1);
});

test('treats placeholder options as never matching a real answer', () => {
  assert.equal(isPlaceholderOption({ text: 'Select...', value: '' }), true);
  assert.equal(isPlaceholderOption({ text: 'Choose one', value: 'x' }), true);
  assert.equal(isPlaceholderOption({ text: 'Canada', value: 'ca' }), false);
});
