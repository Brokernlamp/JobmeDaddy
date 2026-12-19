import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGmailComposeUrl,
  buildOutreachDraft,
  buildWhatsAppUrl,
  extractContacts,
  isHiringPostText,
} from '../src/core/outreach.js';

test('extractContacts extracts emails and phone numbers while filtering noreply and images', () => {
  const sample = `
    We're hiring a WordPress & React developer!
    Send CV to wpbadgers@gmail.com or noreply@linkedin.com.
    WhatsApp: +91 79058 67330. Ignore logo@2x.png.
  `;
  const { emails, phones } = extractContacts(sample);
  assert.deepEqual(emails, ['wpbadgers@gmail.com']);
  assert.equal(phones.length, 1);
  assert.equal(phones[0].digits, '917905867330');
});

test('isHiringPostText detects hiring intent', () => {
  assert.equal(isHiringPostText("We're hiring! Send your resume to hr@acme.io"), true);
  assert.equal(isHiringPostText('Had a great coffee today'), false);
});

test('buildOutreachDraft and URL builders produce valid Gmail and WhatsApp links', () => {
  const draft = buildOutreachDraft({
    profile: { contact: { fullName: 'Ada Lovelace' }, yearsOfExperience: 4 },
    roleTitle: 'WordPress Developer',
    company: 'WP Badgers',
    matchedSkills: ['WordPress', 'PHP', 'React'],
  });
  assert.match(draft.subject, /WordPress Developer/);
  assert.match(draft.body, /Ada Lovelace/);
  assert.match(draft.body, /WordPress, PHP, React/);

  const gmail = buildGmailComposeUrl({ to: 'wpbadgers@gmail.com', ...draft });
  assert.ok(gmail.startsWith('https://mail.google.com/mail/?'));
  assert.match(gmail, /wpbadgers%40gmail\.com/);

  const wa = buildWhatsAppUrl({ phoneDigits: '917905867330', text: draft.body });
  assert.ok(wa.startsWith('https://wa.me/917905867330?text='));
});
