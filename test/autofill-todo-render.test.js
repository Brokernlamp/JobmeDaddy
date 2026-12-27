import test from 'node:test';
import assert from 'node:assert/strict';
import { renderAutofillTodo, reportNodes } from '../src/panel/render.js';

function withDocument(callback) {
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement(tagName) {
      return {
        tagName,
        children: [],
        style: {},
        attributes: {},
        append(...nodes) {
          this.children.push(...nodes);
        },
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
      };
    },
  };
  try {
    callback();
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

test('only active checklist rows animate; idle pending and skipped rows remain static', () => {
  withDocument(() => {
    const items = [
      { label: 'Country', status: 'pending' },
      { label: 'Gender', status: 'skipped' },
      { label: 'Name', status: 'success' },
    ];
    const [, idleList] = renderAutofillTodo(items, false);
    const [, busyList] = renderAutofillTodo(items, true);

    assert.equal(idleList.children[0].children[0].className, 'todo-marker');
    assert.equal(idleList.children[0].children[0].attributes['aria-label'], 'Not started');
    assert.equal(idleList.children[1].children[0].className, 'todo-marker');
    assert.equal(busyList.children[0].children[0].className, 'todo-spinner');
    assert.equal(busyList.children[1].children[0].className, 'todo-marker');
    assert.equal(busyList.children[2].children[0].textContent, '✓');
  });
});

test('AI API failures appear as an accessible report alert', () => {
  withDocument(() => {
    const nodes = reportNodes({
      todo: [],
      aiErrors: ['Gemini usage limit reached.'],
      success: [],
      failed: [],
      needsReview: [],
      filled: [],
      drafted: [],
      learned: [],
      chatFilled: [],
      review: [],
      chatReview: [],
      skipped: [],
    });
    const alert = nodes.find((node) => node.attributes.role === 'alert');
    assert.ok(alert);
    assert.match(alert.textContent, /Gemini usage limit reached/);
    assert.match(alert.textContent, /left for your review/);
  });
});
