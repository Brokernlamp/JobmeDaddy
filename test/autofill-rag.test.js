import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAutofillCorpus, retrieveRelevantContext, tokenize } from '../src/core/autofill-rag.js';

test('tokenizes multi-word application questions', () => {
  assert.ok(tokenize('Highest education university').includes('university'));
  assert.ok(tokenize('Previous employer').includes('employer'));
});

test('RAG retrieves relevant education and saved answers for university questions', () => {
  const input = {
    profile: {
      contact: { fullName: 'Ada Lovelace', location: 'London' },
      education: [{ school: 'Savitribai Phule Pune University', degree: 'BSc', field: 'Computer Science' }],
      experience: [{ title: 'Software Engineer', company: 'Analytical Co' }],
      skills: ['JavaScript', 'Python'],
    },
    job: { title: 'Backend Engineer', company: 'Acme' },
    learned: [{ confirmed: true, label: 'University name', value: 'Savitribai Phule Pune University' }],
    field: { label: 'Which university did you attend?', name: 'university', context: 'Education university college' },
  };
  const corpus = buildAutofillCorpus(input);
  assert.ok(corpus.some((chunk) => chunk.text.includes('Savitribai')));

  const relevant = retrieveRelevantContext(input, { limit: 4, maxChars: 1800 });
  assert.ok(relevant.some((chunk) => chunk.text.includes('Savitribai')));
});

test('RAG adds reasoned resume facts such as current role and skill years', () => {
  const profile = {
    contact: { fullName: 'Ada Lovelace' },
    experience: [
      { title: 'Engineer', company: 'Old Co', startDate: 'Jan 2015', endDate: 'Dec 2017' },
      { title: 'Senior Engineer', company: 'Now Co', startDate: 'Jan 2019', current: true, bullets: ['Built APIs in Python'] },
    ],
    education: [{ school: 'Pune University', degree: 'BSc', field: 'CS' }],
    skills: ['Python'],
  };
  const corpus = buildAutofillCorpus({ profile, job: {}, field: {} });
  const facts = corpus.find((chunk) => chunk.source === 'candidate.structured_facts');
  assert.ok(facts, 'structured facts chunk is present');
  assert.match(facts.text, /Current role: Senior Engineer at Now Co/);
  assert.match(facts.text, /Highest education: BSc from Pune University/);
  assert.match(facts.text, /Years of Python/);
});

test('RAG keeps retrieval bounded', () => {
  const input = {
    profile: {
      education: [{ school: 'University A' }, { school: 'University B' }],
      experience: [{ title: 'Engineer', company: 'Company A' }],
      skills: ['Node.js', 'React', 'SQL'],
    },
    job: { title: 'Engineer', requirements: ['Node.js'] },
    field: { label: 'Skills', context: 'Technical skills technologies' },
  };
  const relevant = retrieveRelevantContext(input, { limit: 2, maxChars: 180 });
  assert.ok(relevant.length <= 2);
  assert.ok(relevant.reduce((sum, chunk) => sum + chunk.text.length, 0) <= 180);
});

test('contact evidence is split so unrelated answers do not carry email or phone data', () => {
  const input = {
    profile: {
      contact: {
        fullName: 'Ada Lovelace',
        email: 'ada.private@example.com',
        phone: '555-1234',
      },
    },
    field: { label: 'What is your full name?' },
  };
  const relevant = retrieveRelevantContext(input);
  assert.ok(relevant.some((chunk) => chunk.text.includes('Ada Lovelace')));
  assert.ok(relevant.every((chunk) => !chunk.text.includes('ada.private@example.com')));
  assert.ok(relevant.every((chunk) => !chunk.text.includes('555-1234')));
});
