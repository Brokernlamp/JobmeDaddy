import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomLinkedInQuery,
  buildLinkedInContentSearchUrl,
  fallbackLinkedInQueries,
  parseColdEmailResponse,
  parseMarketFiltersResponse,
  parseQueriesResponse,
} from '../src/core/gemini.js';

test('fallbackLinkedInQueries builds queries from resume title and skills', () => {
  const queries = fallbackLinkedInQueries({
    experience: [{ title: 'Backend Engineer' }],
    skills: ['Node.js', 'PostgreSQL', 'Docker'],
  });
  assert.ok(queries.length >= 2);
  assert.match(queries[0], /Backend Engineer/i);
});

test('buildLinkedInContentSearchUrl targets LinkedIn content search sorted by date_posted', () => {
  const url = buildLinkedInContentSearchUrl('Node.js hiring email');
  assert.ok(url.startsWith('https://www.linkedin.com/search/results/content/?'));
  assert.match(url, /keywords=Node\.js\+hiring\+email/);
  assert.match(url, /sortBy=%22date_posted%22/);
});

test('parseQueriesResponse parses JSON array or falls back cleanly', () => {
  assert.deepEqual(
    parseQueriesResponse('["react hiring email", "frontend hiring"]', {}),
    ['react hiring email', 'frontend hiring'],
  );
  const fb = parseQueriesResponse('invalid', { skills: ['Go'] });
  assert.ok(fb.length >= 1);
});

test('parseColdEmailResponse extracts subject and body JSON', () => {
  const parsed = parseColdEmailResponse(
    '```json\n{"subject":"Backend Role","body":"Hi, I have 4 years in Node.js."}\n```',
    { subject: 'Fallback', body: 'Fallback' },
  );
  assert.equal(parsed.subject, 'Backend Role');
  assert.match(parsed.body, /Node\.js/);
});

test('parseMarketFiltersResponse extracts roleTitle, experienceLevel, workMode, and queries', () => {
  const parsed = parseMarketFiltersResponse(
    '{"roleTitle":"Full Stack Engineer","experienceLevel":"mid","workMode":"remote","queries":["full stack hiring email","react node hiring"]}',
    {},
  );
  assert.equal(parsed.roleTitle, 'Full Stack Engineer');
  assert.equal(parsed.experienceLevel, 'mid');
  assert.equal(parsed.workMode, 'remote');
  assert.deepEqual(parsed.queries, ['full stack hiring email', 'react node hiring']);
});

test('buildCustomLinkedInQuery combines role, workMode, and contact filter', () => {
  assert.equal(
    buildCustomLinkedInQuery({ keywords: 'react developer', workMode: 'remote', contactType: 'email' }),
    'react developer remote hiring email',
  );
  assert.equal(
    buildCustomLinkedInQuery({ keywords: 'nodejs', workMode: '', contactType: 'whatsapp' }),
    'nodejs hiring whatsapp',
  );
});
