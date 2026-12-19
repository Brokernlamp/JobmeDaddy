import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemsToLines } from '../src/core/pdf-lines.js';

const item = (str, x, y, width = str.length * 6) => ({ str, transform: [1, 0, 0, 1, x, y], width });

test('items on the same baseline are joined with spaces, top line first', () => {
  const lines = itemsToLines([
    item('Engineer', 50, 680),
    item('Jane', 50, 700),
    item('Doe', 85, 700),
  ]);
  assert.deepEqual(lines, ['Jane Doe', 'Engineer']);
});

test('touching fragments are rejoined without a space and tiny baseline drift is tolerated', () => {
  const lines = itemsToLines([
    item('Sen', 50, 700, 18),
    item('ior', 68, 701, 18),
    item('Engineer', 100, 700),
  ]);
  assert.deepEqual(lines, ['Senior Engineer']);
});
