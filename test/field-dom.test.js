import test from 'node:test';
import assert from 'node:assert/strict';
import { hasValue, readValue, sanitizeDomContext } from '../src/content/field-dom.js';

test('a non-input combobox showing only placeholder text is not a filled value', () => {
  const placeholderSpan = { textContent: 'Select an option', className: 'select2-selection__placeholder' };
  const trigger = (text, placeholder) => ({
    tagName: 'SPAN',
    textContent: text,
    getAttribute: (name) => (name === 'role' ? 'combobox' : null),
    querySelector: () => placeholder,
  });
  assert.equal(hasValue(trigger('Select an option', placeholderSpan)), false);
  assert.equal(hasValue(trigger('India', null)), true);
});

test('selected options with empty values still count when their visible text is meaningful', () => {
  const select = {
    tagName: 'SELECT',
    selectedOptions: [{ text: "Bachelor's", value: '' }],
  };
  assert.equal(hasValue(select), true);
  assert.equal(readValue(select), "Bachelor's");
});

test('fieldLabel resolves aria-labelledby inside an open shadow root', async () => {
  const { fieldLabel } = await import('../src/content/field-dom.js');
  const shadowLabel = { innerText: 'Shadow Email Address' };
  const shadowRoot = {
    getElementById(id) {
      return id === 'shadow-email-label' ? shadowLabel : null;
    },
  };
  const doc = {
    getElementById() {
      return null;
    },
  };
  const input = {
    tagName: 'INPUT',
    labels: [],
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      if (name === 'aria-labelledby') return 'shadow-email-label';
      return null;
    },
  };
  assert.equal(fieldLabel(input, doc), 'Shadow Email Address');
});

test('selected placeholder options with empty values remain empty', () => {
  const select = {
    tagName: 'SELECT',
    selectedOptions: [{ text: 'Select...', value: '' }],
  };
  assert.equal(hasValue(select), false);
  assert.equal(readValue(select), '');
});

test('fieldLabel resolves aria-labelledby inside an open shadow root', async () => {
  const { fieldLabel } = await import('../src/content/field-dom.js');
  const shadowLabel = { innerText: 'Shadow Email Address' };
  const shadowRoot = {
    getElementById(id) {
      return id === 'shadow-email-label' ? shadowLabel : null;
    },
  };
  const doc = {
    getElementById() {
      return null;
    },
  };
  const input = {
    tagName: 'INPUT',
    labels: [],
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      if (name === 'aria-labelledby') return 'shadow-email-label';
      return null;
    },
  };
  assert.equal(fieldLabel(input, doc), 'Shadow Email Address');
});

test('sanitizes existing values from nearby form text', () => {
  const root = {
    querySelectorAll: () => [{ value: 'Ada Lovelace' }],
  };
  assert.equal(
    sanitizeDomContext('Full name: Ada Lovelace | University', root),
    'Full name: [existing value] | University',
  );
});

test('fieldLabel resolves aria-labelledby inside an open shadow root', async () => {
  const { fieldLabel } = await import('../src/content/field-dom.js');
  const shadowLabel = { innerText: 'Shadow Email Address' };
  const shadowRoot = {
    getElementById(id) {
      return id === 'shadow-email-label' ? shadowLabel : null;
    },
  };
  const doc = {
    getElementById() {
      return null;
    },
  };
  const input = {
    tagName: 'INPUT',
    labels: [],
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      if (name === 'aria-labelledby') return 'shadow-email-label';
      return null;
    },
  };
  assert.equal(fieldLabel(input, doc), 'Shadow Email Address');
});

test('sanitizes the custom control value when there is no queryable parent', () => {
  const button = {
    value: '',
    innerText: 'India',
    textContent: 'India',
    matches: (selector) => selector === 'button, [role="combobox"]',
  };
  assert.equal(sanitizeDomContext('Country: India', null, button), 'Country: [existing value]');
});

test('fieldLabel resolves aria-labelledby inside an open shadow root', async () => {
  const { fieldLabel } = await import('../src/content/field-dom.js');
  const shadowLabel = { innerText: 'Shadow Email Address' };
  const shadowRoot = {
    getElementById(id) {
      return id === 'shadow-email-label' ? shadowLabel : null;
    },
  };
  const doc = {
    getElementById() {
      return null;
    },
  };
  const input = {
    tagName: 'INPUT',
    labels: [],
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      if (name === 'aria-labelledby') return 'shadow-email-label';
      return null;
    },
  };
  assert.equal(fieldLabel(input, doc), 'Shadow Email Address');
});

test('does not redact checkbox sentinel values as ordinary words', () => {
  const root = {
    querySelectorAll: () => [{ type: 'checkbox', value: 'on' }],
  };
  assert.equal(sanitizeDomContext('Application on hold', root), 'Application on hold');
});

test('fieldLabel resolves aria-labelledby inside an open shadow root', async () => {
  const { fieldLabel } = await import('../src/content/field-dom.js');
  const shadowLabel = { innerText: 'Shadow Email Address' };
  const shadowRoot = {
    getElementById(id) {
      return id === 'shadow-email-label' ? shadowLabel : null;
    },
  };
  const doc = {
    getElementById() {
      return null;
    },
  };
  const input = {
    tagName: 'INPUT',
    labels: [],
    getRootNode: () => shadowRoot,
    getAttribute(name) {
      if (name === 'aria-labelledby') return 'shadow-email-label';
      return null;
    },
  };
  assert.equal(fieldLabel(input, doc), 'Shadow Email Address');
});
