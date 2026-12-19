import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hiddenListingKeys, isFilterActive, normalizeUrl } from '../src/core/listing-filter.js';

const listings = [
  { key: 'low', url: 'https://www.naukri.com/job/1', score: 30 },
  { key: 'unscored', url: 'https://www.naukri.com/job/2', score: null },
  { key: 'high', url: 'https://www.naukri.com/job/3', score: 70 },
];

test('min score hides only scored cards below the threshold', () => {
  const hidden = hiddenListingKeys(listings, { minScore: 40 });
  assert.deepEqual([...hidden], ['low']);
});

test('no filter hides nothing', () => {
  assert.equal(hiddenListingKeys(listings, { minScore: 0, hideApplied: false }).size, 0);
});

test('hide applied matches URLs ignoring query string, hash, case, and trailing slash', () => {
  const cards = [{ key: 'a', url: 'https://www.naukri.com/Job/1?src=search', score: 90 }];
  const hidden = hiddenListingKeys(cards, { hideApplied: true, appliedUrls: ['https://www.naukri.com/job/1/#top'] });
  assert.deepEqual([...hidden], ['a']);
});

test('hide applied leaves cards alone when the option is off', () => {
  const cards = [{ key: 'a', url: 'https://www.naukri.com/job/1', score: 90 }];
  assert.equal(hiddenListingKeys(cards, { hideApplied: false, appliedUrls: ['https://www.naukri.com/job/1'] }).size, 0);
});

test('isFilterActive is true only when a filter option is on', () => {
  assert.equal(isFilterActive({ minScore: 0, hideApplied: false }), false);
  assert.equal(isFilterActive({ minScore: 60 }), true);
  assert.equal(isFilterActive({ hideApplied: true }), true);
});

test('normalizeUrl returns an empty string for missing or invalid URLs', () => {
  assert.equal(normalizeUrl(''), '');
  assert.equal(normalizeUrl('not a url'), '');
});
