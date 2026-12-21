import test from 'node:test';
import assert from 'node:assert/strict';
import { fillNativeSelect } from '../src/content/autofill-interaction.js';

test('native select is genuinely selected and verified', () => {
  class MockEvent {
    constructor(type, options = {}) {
      this.type = type;
      this.bubbles = !!options.bubbles;
    }
  }
  globalThis.Event = globalThis.Event || MockEvent;
  globalThis.InputEvent = globalThis.InputEvent || MockEvent;
  globalThis.FocusEvent = globalThis.FocusEvent || MockEvent;

  const unitedStates = { text: 'United States', value: 'us' };
  const unitedKingdom = { text: 'United Kingdom', value: 'gb' };
  const india = { text: 'India', value: 'in' };
  const el = {
    tagName: 'SELECT',
    options: [unitedStates, unitedKingdom, india],
    value: '',
    selectedOptions: [],
    focus() {},
    dispatchEvent() {},
  };
  Object.defineProperty(el, 'selectedOptions', {
    get() {
      return this.options.filter((option) => option.value === this.value);
    },
  });

  const result = fillNativeSelect(el, 'India');
  assert.equal(result.ok, true);
  assert.equal(el.value, 'in');
  assert.equal(el.selectedOptions[0].text, 'India');
});

test('native select leaves an ambiguous option unselected', () => {
  const el = {
    tagName: 'SELECT',
    options: [
      { text: 'Choose...', value: '' },
      { text: 'United States', value: 'us' },
    ],
    value: '',
    selectedOptions: [],
    focus() {},
    dispatchEvent() {},
  };
  Object.defineProperty(el, 'selectedOptions', {
    get() {
      return this.options.filter((option) => option.value === this.value);
    },
  });

  const result = fillNativeSelect(el, 'India');
  assert.equal(result.ok, false);
  assert.equal(el.value, '');
});
