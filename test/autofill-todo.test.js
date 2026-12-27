import test from 'node:test';
import assert from 'node:assert/strict';
import { scanAutofillTodo } from '../src/content/dom-fill.js';

function createFormFixture() {
  const controls = [];
  const body = { parentElement: null };
  const doc = {
    body,
    defaultView: {
      getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    },
    getElementById: () => null,
    querySelectorAll(selector) {
      if (selector === '*') return [];
      if (selector === 'input[type="radio"], input[type="checkbox"]') return [];
      if (selector.includes('[contenteditable')) return controls;
      return [];
    },
  };
  const block = {
    innerText: '',
    parentElement: body,
    querySelectorAll: () => controls,
    matches: () => false,
  };
  const addControl = ({ label, tagName = 'INPUT', type = 'text', value = '', required = false, selectedOptions = [] }) => {
    const control = {
      ownerDocument: doc,
      tagName,
      type,
      value,
      required,
      disabled: false,
      readOnly: false,
      labels: [],
      name: label.toLowerCase().replace(/\s+/g, '_'),
      id: '',
      autocomplete: '',
      selectedOptions,
      getClientRects: () => [{}],
      getAttribute(name) {
        if (name === 'aria-label') return label;
        if (name === 'role') return '';
        return null;
      },
      closest(selector) {
        if (selector === 'jobmedaddy-panel' || selector === '[role="option"]') return null;
        return block;
      },
      matches: () => false,
    };
    controls.push(control);
    block.innerText += `${label} `;
    return control;
  };

  return { doc, addControl };
}

test('initial checklist counts filled fields and identifies fields the engine will skip', () => {
  const { doc, addControl } = createFormFixture();
  addControl({ label: 'First Name', value: 'Prefilled applicant', required: true });
  addControl({
    label: 'Highest Education',
    tagName: 'SELECT',
    type: 'select-one',
    selectedOptions: [{ text: "Bachelor's", value: '' }],
  });
  addControl({ label: 'Country', tagName: 'SELECT', type: 'select-one' });
  addControl({ label: 'Gender', tagName: 'SELECT', type: 'select-one' });

  const todo = scanAutofillTodo(doc);
  assert.deepEqual(todo.map(({ label, status }) => [label, status]), [
    ['First Name', 'success'],
    ['Highest Education', 'success'],
    ['Country', 'pending'],
    ['Gender', 'skipped'],
  ]);
  assert.equal(todo.find((item) => item.label === 'First Name').status, 'success');
  assert.equal(todo.find((item) => item.label === 'Highest Education').status, 'success');
  assert.equal(todo.find((item) => item.label === 'Country').status, 'pending');
  assert.equal(todo.find((item) => item.label === 'Gender').status, 'skipped');
  assert.equal(todo.find((item) => item.label === 'Gender').reason, 'demographic question');
});

test('contenteditable fields with existing text count as already filled', () => {
  const { doc, addControl } = createFormFixture();
  const field = addControl({ label: 'Introduction', tagName: 'DIV', type: '' });
  field.isContentEditable = true;
  field.innerText = 'Existing introduction';

  const todo = scanAutofillTodo(doc);
  assert.equal(todo.find((item) => item.label === 'Introduction').status, 'success');
});
