import { test } from 'node:test';
import assert from 'node:assert/strict';
import { experienceCheck, experienceRange, experienceYears, rankOrder, scoreCard } from '../src/core/listing-rank.js';
import { outermostListingNodes } from '../src/adapters/listings.js';

const profile = (skills) => ({
  skills,
  detectedSkills: [],
  experience: [],
  yearsOfExperience: null,
});

test('experienceYears reads the largest figure from card text', () => {
  assert.equal(experienceYears('3-5 Yrs'), 5);
  assert.equal(experienceYears('5+ years of experience'), 5);
  assert.equal(experienceYears('Exp: 2 years'), 2);
  assert.equal(experienceYears('Remote, full time'), null);
});

test('rankOrder puts the highest score first, unscored cards last, and keeps page order for ties', () => {
  const ranked = rankOrder([
    { key: 'a', score: null },
    { key: 'b', score: 55 },
    { key: 'c', score: 80 },
    { key: 'd', score: 55 },
  ]).map((item) => item.key);
  assert.deepEqual(ranked, ['c', 'b', 'd', 'a']);
});

test('scoreCard returns null for an empty card instead of a misleading zero', () => {
  assert.equal(scoreCard(profile(['Python']), { title: '', snippet: '', tags: [] }), null);
});

test('nested listing matches keep only the outermost card node', () => {
  const inner = { contains: () => false };
  const outer = { contains: (node) => node === inner };
  assert.deepEqual(outermostListingNodes([inner, outer]), [outer]);
  assert.deepEqual(outermostListingNodes([outer, inner, outer]), [outer]);
});

test('experienceCheck marks a card red when the user is outside the required range', () => {
  const me = { ...profile([]), yearsOfExperience: 2 };
  assert.deepEqual(experienceRange('3-5 Yrs'), { min: 3, max: 5 });
  assert.deepEqual(experienceRange('10+ Yrs'), { min: 10, max: null });
  assert.equal(experienceCheck(me, { experience: '3-5 Yrs' }), 'mismatch');
  assert.equal(experienceCheck({ ...me, yearsOfExperience: 4 }, { experience: '3-5 Yrs' }), 'match');
  assert.equal(experienceCheck({ ...me, yearsOfExperience: 5 }, { experience: '3-5 Yrs' }), 'match');
  assert.equal(experienceCheck({ ...me, yearsOfExperience: 12 }, { experience: '10+ Yrs' }), 'match');
});

test('experienceCheck returns null when the years or the required range are unknown', () => {
  assert.equal(experienceCheck(profile([]), { experience: '3-5 Yrs' }), null);
  assert.equal(experienceCheck({ ...profile([]), yearsOfExperience: 4 }, { experience: '', snippet: 'Remote role' }), null);
});

test('a card whose tags match the resume gets a score, and a card with unrelated tags does not', () => {
  const card = (tags) => ({ title: 'Backend Engineer', company: 'Acme', snippet: 'Build APIs.', tags, experience: '' });
  const me = profile(['Python', 'PostgreSQL']);
  const good = scoreCard(me, card(['Python', 'PostgreSQL']));
  const unrelated = scoreCard(me, card(['Welding', 'Forklift']));
  assert.equal(typeof good.score, 'number');
  assert.equal(unrelated.score, 0);
  assert.deepEqual(good.matched.map((skill) => skill.toLowerCase()).sort(), ['postgresql', 'python']);
});
