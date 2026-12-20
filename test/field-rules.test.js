import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyField, profileValue } from '../src/core/field-rules.js';

test('never fills sensitive questions even when they look like profile fields', () => {
  const salary = classifyField({ label: 'Desired salary', type: 'text', tag: 'input' });
  const visa = classifyField({ label: 'Will you now require visa sponsorship?', type: 'text', tag: 'input' });
  assert.deepEqual(salary, { kind: 'skip', reason: 'pay question' });
  assert.deepEqual(visa, { kind: 'skip', reason: 'work authorization' });
});

test('maps common contact labels and autocomplete hints to profile keys', () => {
  assert.deepEqual(classifyField({ label: 'Email Address', type: 'email', tag: 'input' }), { kind: 'profile', key: 'email' });
  assert.deepEqual(classifyField({ label: 'Name', type: 'text', tag: 'input', autocomplete: 'given-name' }), { kind: 'profile', key: 'firstName' });
});

test('classifies selects by label like any other field', () => {
  assert.deepEqual(classifyField({ label: 'Phone', type: 'select-one', tag: 'select' }), { kind: 'profile', key: 'phone' });
  assert.deepEqual(classifyField({ label: 'Attach your resume', type: 'file', tag: 'input' }), { kind: 'resume' });
  assert.deepEqual(classifyField({ label: 'Why do you want to work here?', type: 'textarea', tag: 'textarea' }), { kind: 'essay' });
});

test('uses the label before the field name, so Lever-style name="name" becomes full name', () => {
  assert.deepEqual(classifyField({ label: 'Full name', name: 'name', type: 'text', tag: 'input' }), { kind: 'profile', key: 'fullName' });
  assert.deepEqual(classifyField({ label: 'Current company', name: 'org', type: 'text', tag: 'input' }), { kind: 'profile', key: 'company' });
});

test('handles required asterisks and underscored field names', () => {
  assert.deepEqual(classifyField({ label: 'First Name *', type: 'text', tag: 'input' }), { kind: 'profile', key: 'firstName' });
  assert.deepEqual(classifyField({ name: 'job_application[first_name]', type: 'text', tag: 'input' }), { kind: 'profile', key: 'firstName' });
  assert.deepEqual(classifyField({ name: 'urls[LinkedIn]', type: 'text', tag: 'input' }), { kind: 'profile', key: 'linkedin' });
});

test('a "Tell me about yourself" field gets the profile summary, not the essay draft', () => {
  assert.deepEqual(classifyField({ label: 'Tell me about yourself', type: 'textarea', tag: 'textarea' }), { kind: 'profile', key: 'summary' });
  assert.equal(profileValue({ summary: 'Backend engineer, 4 years.' }, 'summary'), 'Backend engineer, 4 years.');
});

test('a sensitive label is skipped even when the field name looks harmless', () => {
  assert.deepEqual(classifyField({ label: 'Gender', name: 'name', type: 'select-one', tag: 'select' }), { kind: 'skip', reason: 'demographic question' });
});


test('profileValue returns the first job and school for company, title and school', () => {
  const profile = {
    contact: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
    experience: [{ title: 'Engineer', company: 'Analytical Co' }],
    education: [{ school: 'UCL', degree: 'BSc' }],
  };
  assert.equal(profileValue(profile, 'company'), 'Analytical Co');
  assert.equal(profileValue(profile, 'school'), 'UCL');
  assert.equal(profileValue(profile, 'website'), '');
});
