import test from 'node:test';
import assert from 'node:assert/strict';
import { dateTextMatches, formatForPlaceholder, monthIndex, parseAnyDate, parseIsoDate } from '../src/core/form-date.js';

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

test('reads common written date forms into one calendar date', () => {
  assert.deepEqual(parseAnyDate('1 August 2024'), { year: 2024, month: 8, day: 1 });
  assert.deepEqual(parseAnyDate('August 1, 2024'), { year: 2024, month: 8, day: 1 });
  assert.deepEqual(parseAnyDate('Aug 2024'), { year: 2024, month: 8, day: 1 });
  assert.deepEqual(parseAnyDate('2024/08/01'), { year: 2024, month: 8, day: 1 });
  assert.equal(parseAnyDate('Immediately'), null);
  assert.equal(parseAnyDate('31 Feb 2024'), null);
});

test('reads numeric dates in the order the placeholder asks for', () => {
  assert.deepEqual(parseAnyDate('01/08/2024', 'DD/MM/YYYY'), { year: 2024, month: 8, day: 1 });
  assert.deepEqual(parseAnyDate('01/08/2024', 'MM/DD/YYYY'), { year: 2024, month: 1, day: 8 });
  assert.deepEqual(parseAnyDate('15/03/95', 'dd/mm/yy'), { year: 1995, month: 3, day: 15 });
});
