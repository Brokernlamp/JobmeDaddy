import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fillCustomDropdown,
  fillNativeSelect,
  getVisibleOptions,
  inspectCustomDropdownOptions,
} from '../src/content/autofill-interaction.js';
import { applyValue } from '../src/content/dom-fill.js';
import { scanApplicationControls } from '../src/content/form-scanner.js';

function createSelect(options, initialIndex = 0) {
  let selectedIndex = initialIndex;
  const el = {
    tagName: 'SELECT',
    options,
    focus() {},
    dispatchEvent() {},
  };
  Object.defineProperties(el, {
    selectedIndex: {
      get: () => selectedIndex,
      set: (index) => { selectedIndex = index; },
    },
    value: {
      get: () => options[selectedIndex]?.value || '',
      set: (value) => { selectedIndex = options.findIndex((option) => option.value === value); },
    },
    selectedOptions: {
      get: () => selectedIndex >= 0 ? [options[selectedIndex]] : [],
    },
  });
  return el;
}

test('native select is genuinely selected and verified', async () => {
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
  const el = createSelect([unitedStates, unitedKingdom, india], -1);

  const result = await fillNativeSelect(el, 'India');
  assert.equal(result.ok, true);
  assert.equal(el.value, 'in');
  assert.equal(el.selectedOptions[0].text, 'India');
});

test('native select can choose a meaningful option whose value is empty', async () => {
  const el = createSelect([
    { text: 'Select...', value: '' },
    { text: "Bachelor's", value: '' },
  ]);

  const result = await fillNativeSelect(el, "Bachelor's");
  assert.equal(result.ok, true);
  assert.equal(el.selectedIndex, 1);
  assert.equal(el.selectedOptions[0].text, "Bachelor's");
});

test('native select leaves an ambiguous option unselected', async () => {
  const el = createSelect([
    { text: 'Choose...', value: '' },
    { text: 'United States', value: 'us' },
  ]);

  const result = await fillNativeSelect(el, 'India');
  assert.equal(result.ok, false);
  assert.equal(el.value, '');
});

test('AI text answers succeed only when the page retains the dispatched value', async () => {
  globalThis.InputEvent ||= class extends Event {};
  globalThis.FocusEvent ||= class extends Event {};

  const acceptedEvents = [];
  const acceptingField = {
    tagName: 'INPUT',
    type: 'text',
    value: '',
    focus() {},
    getAttribute() { return null; },
    dispatchEvent(event) {
      acceptedEvents.push(event.type);
      return true;
    },
  };
  const accepted = await applyValue(acceptingField, 'Ada Lovelace');
  assert.equal(accepted.ok, true);
  assert.equal(acceptingField.value, 'Ada Lovelace');
  assert.ok(acceptedEvents.includes('input'));
  assert.ok(acceptedEvents.includes('change'));

  const rejectingField = {
    ...acceptingField,
    value: '',
    dispatchEvent(event) {
      if (event.type === 'input') this.value = '';
      return true;
    },
  };
  const rejected = await applyValue(rejectingField, 'Ada Lovelace');
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /did not retain/);
});

test('delayed framework rollback is detected before reporting success', async () => {
  const field = {
    tagName: 'INPUT',
    type: 'text',
    value: '',
    focus() {},
    getAttribute() { return null; },
    dispatchEvent(event) {
      if (event.type === 'input') setTimeout(() => { this.value = ''; }, 5);
      return true;
    },
  };
  const result = await applyValue(field, 'Ada Lovelace');
  assert.equal(result.ok, false);
  assert.match(result.reason, /did not retain/);
});

test('plain buttons are not treated as custom dropdowns', async () => {
  let clicked = false;
  const result = await applyValue({
    tagName: 'BUTTON',
    getAttribute(name) {
      return name === 'role' ? 'button' : null;
    },
    click() {
      clicked = true;
    },
  }, 'India');
  assert.equal(result.ok, false);
  assert.match(result.reason, /not a dropdown/);
  assert.equal(clicked, false);
});

test('dialog popup buttons are not scanned or routed to custom dropdown filling', async () => {
  let clicked = false;
  const button = {
    tagName: 'BUTTON',
    getAttribute(name) {
      return name === 'aria-haspopup' ? 'dialog' : null;
    },
    getClientRects: () => [{}],
    closest: () => null,
    click() {
      clicked = true;
    },
  };
  const doc = {
    querySelectorAll(selector) {
      return selector === '*' ? [] : [button];
    },
  };

  assert.deepEqual(scanApplicationControls(doc), []);
  const result = await applyValue(button, 'India');
  assert.equal(result.ok, false);
  assert.match(result.reason, /not a dropdown/);
  assert.equal(clicked, false);
});

test('visible custom options are found inside an open shadow root', () => {
  const option = {
    ownerDocument: null,
    textContent: 'India',
    getClientRects: () => [{}],
    closest: () => null,
  };
  const listbox = {
    id: 'country-options',
    querySelectorAll(selector) {
      return selector === '*' ? [option] : [option];
    },
  };
  const shadowRoot = {
    querySelectorAll(selector) {
      return selector === '[id]' || selector === '*' ? [listbox] : [];
    },
  };
  const host = { shadowRoot };
  const doc = {
    defaultView: { getComputedStyle: () => ({ display: 'block', visibility: 'visible' }) },
    querySelectorAll(selector) {
      return selector === '*' ? [host] : [];
    },
    getElementById: () => null,
  };
  shadowRoot.host = host;
  option.ownerDocument = doc;
  const trigger = {
    ownerDocument: doc,
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      return name === 'aria-controls' ? 'country-options' : null;
    },
  };

  assert.deepEqual(getVisibleOptions(trigger), [option]);
});

test('open listboxes with plain button options are read before the portal closes', async () => {
  let options = [];
  const option = {
    ownerDocument: null,
    textContent: 'Technical Leadership',
    getClientRects: () => [{}],
    closest: () => null,
  };
  const listbox = {
    id: 'responsibilities-options',
    getAttribute: (name) => name === 'role' ? 'listbox' : null,
    querySelectorAll(selector) {
      return selector.includes(':scope > *') ? options : [];
    },
  };
  const doc = {
    defaultView: {
      getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
      KeyboardEvent: class {
        constructor(type, init) {
          this.type = type;
          this.key = init.key;
        }
      },
    },
    getElementById: (id) => id === listbox.id ? listbox : null,
    querySelectorAll: () => [],
  };
  option.ownerDocument = doc;
  const trigger = {
    ownerDocument: doc,
    getRootNode: () => doc,
    getAttribute(name) {
      return name === 'aria-controls' ? listbox.id : null;
    },
    click() {
      setTimeout(() => { options = [option]; }, 100);
      setTimeout(() => { options = []; }, 500);
    },
    dispatchEvent(event) {
      if (event.key === 'Escape') options = [];
    },
  };

  const result = await inspectCustomDropdownOptions(trigger);
  assert.deepEqual(result, ['Technical Leadership']);
  assert.deepEqual(options, []);
});

test('a single visible listbox is found when the trigger has no aria-controls id', () => {
  const option = {
    ownerDocument: null,
    textContent: 'Program Management',
    getClientRects: () => [{}],
    closest: () => null,
  };
  const listbox = {
    getAttribute: (name) => name === 'role' ? 'listbox' : null,
    querySelectorAll(selector) {
      return selector.includes(':scope > *') ? [option] : [];
    },
  };
  const doc = {
    defaultView: { getComputedStyle: () => ({ display: 'block', visibility: 'visible' }) },
    getElementById: () => null,
    querySelectorAll(selector) {
      return selector === '[role="listbox"]' || selector === '*' ? [listbox] : [];
    },
  };
  option.ownerDocument = doc;
  const trigger = {
    ownerDocument: doc,
    getRootNode: () => doc,
    getAttribute: () => null,
  };

  assert.deepEqual(getVisibleOptions(trigger), [option]);
});

test('custom dropdown waits for a delayed committed selection', async () => {
  globalThis.InputEvent ||= class extends Event {};
  globalThis.FocusEvent ||= class extends Event {};

  let options = [];
  const committedNode = {
    ownerDocument: null,
    textContent: '',
    innerText: '',
    getClientRects: () => [{}],
  };
  const listbox = {
    querySelectorAll(selector) {
      return selector === '*' || selector.includes('[role="option"]') ? options : [];
    },
  };
  const container = {
    querySelectorAll(selector) {
      return selector.includes('single-value') || selector.includes('data-testid') ||
        selector.includes('aria-selected')
        ? [committedNode]
        : selector === '*' ? [committedNode] : [];
    },
  };
  const doc = {
    defaultView: { getComputedStyle: () => ({ display: 'block', visibility: 'visible' }) },
    getElementById: () => listbox,
    querySelectorAll: () => [],
  };
  committedNode.ownerDocument = doc;
  const option = {
    ownerDocument: doc,
    textContent: 'India',
    innerText: 'India',
    getClientRects: () => [{}],
    getAttribute: () => null,
    closest: () => null,
    click() {
      setTimeout(() => {
        options = [];
        committedNode.textContent = 'India';
        committedNode.innerText = 'India';
      }, 250);
    },
  };
  options = [option];
  const trigger = {
    ownerDocument: doc,
    tagName: 'BUTTON',
    value: '',
    innerText: '',
    focus() {},
    dispatchEvent() {},
    getRootNode: () => doc,
    getAttribute(name) {
      return name === 'aria-controls' ? 'country-options' : null;
    },
    closest(selector) {
      return selector.includes('[class*="container"]') ? container : null;
    },
    click() {},
  };

  const startedAt = Date.now();
  const result = await fillCustomDropdown(trigger, 'India');
  assert.equal(result.ok, true);
  assert.ok(Date.now() - startedAt >= 250);
});
