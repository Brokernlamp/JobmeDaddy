import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKnowledgeJson, knowledgeToChunks } from '../src/core/resume-knowledge.js';
import { buildAutofillCorpus } from '../src/core/autofill-rag.js';

test('parseKnowledgeJson accepts fenced JSON and rejects non-object output', () => {
  assert.deepEqual(parseKnowledgeJson('```json\n{"skills":{}}\n```'), { skills: {} });
  assert.equal(parseKnowledgeJson('Sorry, I cannot help'), null);
  assert.equal(parseKnowledgeJson('[1,2]'), null);
});

test('knowledgeToChunks skips unknown facts and sensitive skill groups', () => {
  const chunks = knowledgeToChunks({
    experience: [
      { company: 'Acme', title: 'Engineer', status: 'explicit', bullets: ['Built APIs'] },
      { company: 'Ghost', title: 'Guess', status: 'unknown' },
    ],
    skills: { languages: ['JavaScript'], visaStatus: ['H1B'] },
  });
  const text = chunks.map((c) => c.text).join('\n');
  assert.match(text, /Acme/);
  assert.doesNotMatch(text, /Ghost/);
  assert.match(text, /JavaScript/);
  assert.doesNotMatch(text, /H1B/);
});

test('buildAutofillCorpus indexes LLM knowledge chunks with their source tag', () => {
  const profile = {
    knowledge: { experience: [{ company: 'Initech', title: 'Analyst', status: 'explicit', bullets: ['Ran payroll reports'] }] },
  };
  const chunks = buildAutofillCorpus({ profile, job: {}, field: { label: 'Company' }, learned: [] });
  assert.ok(chunks.some((c) => c.source === 'resume.knowledge.experience' && c.text.includes('Initech')));
});
