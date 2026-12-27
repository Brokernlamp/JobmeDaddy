import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyField, profileValue, repeatableEntryCount } from '../src/core/field-rules.js';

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

test('maps education, experience and skills questions without guessing', () => {
  assert.deepEqual(classifyField({ label: 'Highest level of education', type: 'select-one', tag: 'select' }), { kind: 'profile', key: 'degree' });
  assert.deepEqual(classifyField({ label: 'Years of experience', type: 'text', tag: 'input' }), { kind: 'profile', key: 'yearsExperience' });
  assert.deepEqual(classifyField({ label: 'Technical skills', type: 'text', tag: 'input' }), { kind: 'profile', key: 'skills' });
  assert.deepEqual(classifyField({ label: 'Previous company', type: 'text', tag: 'input' }), { kind: 'profile', key: 'previousCompany' });
});

test('profileValue returns the requested repeated experience and education record', () => {
  const profile = {
    contact: {},
    experience: [
      { title: 'Engineer', company: 'First Co' },
      { title: 'Developer', company: 'Second Co' },
    ],
    education: [
      { school: 'One University', degree: 'BSc', field: 'Computer Science', graduationYear: '2018' },
      { school: 'Two University', degree: 'MSc', field: 'Data Science', graduationYear: '2021' },
    ],
  };
  assert.equal(profileValue(profile, 'company', 1), 'Second Co');
  assert.equal(profileValue(profile, 'title', 1), 'Developer');
  assert.equal(profileValue(profile, 'school', 1), 'Two University');
  assert.equal(profileValue(profile, 'graduationYear', 1), '2021');
  assert.equal(profileValue(profile, 'previousCompany', 0), '');
});

test('profileValue does not crash for partial or legacy profiles', () => {
  assert.equal(profileValue({}, 'fullName'), '');
  assert.equal(profileValue({ experience: null, education: null, skills: null }, 'company'), '');
  assert.equal(profileValue({ skills: ['JavaScript'], detectedSkills: null }, 'skills'), 'JavaScript');
});

test('maps address details from existing optional profile fields without fabricating values', () => {
  assert.deepEqual(classifyField({ label: 'Street Address', tag: 'input' }), { kind: 'profile', key: 'address' });
  assert.deepEqual(classifyField({ label: 'ZIP / Postal Code', tag: 'input' }), { kind: 'profile', key: 'postalCode' });
  assert.deepEqual(classifyField({ label: 'State / Province', tag: 'select' }), { kind: 'profile', key: 'state' });
  assert.deepEqual(classifyField({ label: 'Country', tag: 'select' }), { kind: 'profile', key: 'country' });
  assert.equal(profileValue({ contact: { address: '1 Main Street', postalCode: '411001', state: 'Maharashtra', country: 'India' } }, 'country'), 'India');
  assert.equal(profileValue(null, 'location'), '');
});

test('never fills legal agreements or terms checkboxes', () => {
  assert.deepEqual(classifyField({ label: 'I agree with the terms and conditions', type: 'checkbox', tag: 'input' }), { kind: 'skip', reason: 'legal agreement' });
  assert.deepEqual(classifyField({ label: 'Privacy policy acknowledgement', type: 'checkbox', tag: 'input' }), { kind: 'skip', reason: 'legal agreement' });
});

test('never fills hidden trap fields', () => {
  assert.deepEqual(classifyField({ label: '', name: 'honey-pot', type: 'text', tag: 'input' }), { kind: 'skip', reason: 'hidden trap field' });
});

test('fills date of birth from the profile, but still never fills SSN', () => {
  assert.deepEqual(classifyField({ label: 'Date of birth', type: 'text', tag: 'input' }), { kind: 'profile', key: 'dateOfBirth' });
  assert.equal(profileValue({ contact: { dateOfBirth: '1995-03-15' } }, 'dateOfBirth'), '1995-03-15');
  assert.deepEqual(classifyField({ label: 'Social security number', type: 'text', tag: 'input' }), { kind: 'skip', reason: 'personal identifier' });
});

test('limits repeated work and education blocks to the saved entries', () => {
  const profile = { experience: [{ company: 'Acme' }], education: [{ school: 'MIT' }, { school: 'Pune' }] };
  assert.equal(repeatableEntryCount(profile, 'company'), 1);
  assert.equal(repeatableEntryCount(profile, 'title'), 1);
  assert.equal(repeatableEntryCount(profile, 'school'), 2);
  assert.equal(repeatableEntryCount({}, 'company'), 0);
});
