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

test('buildOutreachDraft is generic: no role or page text, name mention only', () => {
  const draft = buildOutreachDraft({
    profile: { contact: { fullName: 'Ada Lovelace' }, yearsOfExperience: 4 },
    hasResume: true,
  });
  assert.equal(draft.subject, 'Applying for job opportunities');
  assert.match(draft.body, /Ada Lovelace/);
  assert.match(draft.body, /attached my resume/);
  assert.doesNotMatch(draft.body, /Search|LinkedIn|WordPress/);

  const gmail = buildGmailComposeUrl({ to: 'wpbadgers@gmail.com', ...draft });
  assert.ok(gmail.startsWith('https://mail.google.com/mail/?'));
  assert.match(gmail, /wpbadgers%40gmail\.com/);

  const wa = buildWhatsAppUrl({ phoneDigits: '917905867330', text: draft.body });
  assert.ok(wa.startsWith('https://wa.me/917905867330?text='));
});

test('buildOutreachDraft subject uses the search keywords without hiring/contact words', () => {
  assert.equal(
    buildOutreachDraft({ keywords: 'WordPress developer hiring email phone' }).subject,
    'Applying for WordPress developer',
  );
  assert.equal(buildOutreachDraft({ keywords: 'hiring, email, phone' }).subject, 'Applying for job opportunities');
});

test('buildOutreachDraft only says the resume is attached when it really is', () => {
  assert.match(buildOutreachDraft({}).body, /resume is available on request/);
  assert.doesNotMatch(buildOutreachDraft({}).body, /attached/);
  assert.match(buildOutreachDraft({ hasResume: true }).body, /attached my resume/);
});

test('hasSentOutreachForRole blocks duplicate email for same role but allows different role', async () => {
  const { hasSentOutreachForRole } = await import('../src/core/outreach.js');
  const logs = [
    { channel: 'email', recipient: 'hr@acme.com', roleTitle: 'Data Analyst', status: 'sent' },
  ];
  assert.equal(hasSentOutreachForRole(logs, { recipient: 'HR@acme.com', roleTitle: 'data  analyst' }), true);
  assert.equal(hasSentOutreachForRole(logs, { recipient: 'hr@acme.com', roleTitle: 'Data Engineer' }), false);
  assert.equal(hasSentOutreachForRole(logs, { recipient: 'other@acme.com', roleTitle: 'Data Analyst' }), false);
});
