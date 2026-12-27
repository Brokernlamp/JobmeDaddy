import test from 'node:test';
import assert from 'node:assert/strict';
import { dateTextMatches, formatForPlaceholder, monthIndex, parseIsoDate } from '../src/core/form-date.js';

test('parses only real calendar dates in YYYY-MM-DD form', () => {
  assert.deepEqual(parseIsoDate('1995-03-15'), { year: 1995, month: 3, day: 15 });
  assert.equal(parseIsoDate('1995-02-30'), null);
  assert.equal(parseIsoDate('15/03/1995'), null);
  assert.equal(parseIsoDate('1995-03'), null);
});

test('builds the typed format from the placeholder', () => {
  const date = { year: 1995, month: 3, day: 5 };
  assert.equal(formatForPlaceholder('DD/MM/YYYY', date), '05/03/1995');
  assert.equal(formatForPlaceholder('mm-dd-yy', date), '03-05-95');
  assert.equal(formatForPlaceholder('YYYY-MM-DD', date), '1995-03-05');
  assert.equal(formatForPlaceholder('Enter your name', date), '');
});

test('checks the day, month and year shown by a date control in common layouts', () => {
  const date = { year: 1995, month: 3, day: 15 };
  assert.equal(dateTextMatches('15/03/1995', date), true);
  assert.equal(dateTextMatches('Mar 15, 1995', date), true);
  assert.equal(dateTextMatches('03/15/1995', date), true);
  assert.equal(dateTextMatches('15/04/1995', date), false);
  assert.equal(dateTextMatches('', date), false);
});

test('reads month names, including abbreviations', () => {
  assert.equal(monthIndex('March'), 3);
  assert.equal(monthIndex('Sept.'), 9);
  assert.equal(monthIndex('Marching'), 0);
});
