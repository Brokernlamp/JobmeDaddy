// Pure contact extraction and 1-click outreach draft builders for public hiring posts.
// No DOM or chrome access, so it runs under Node tests.

const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}\b/g;
const IGNORED_EMAIL_DOMAINS = /(example\.com|sentry\.io|wixpress\.com|linkedin\.com)$/i;
const IGNORED_EMAIL_LOCAL = /^(noreply|no-reply|donotreply|mailer-daemon)$/i;
const HIRING_SIGNAL = /\b(hiring|we['’]?re hiring|looking for|open role|opening|vacancy|internship|apply|send (your )?(resume|cv)|share (your )?(resume|cv)|dm me|reach out)\b/i;

export function isHiringPostText(text) {
  return HIRING_SIGNAL.test(String(text || ''));
}

export function extractContacts(text) {
  const raw = String(text || '');
  const emailSet = new Set();
  for (const match of raw.matchAll(EMAIL_RE)) {
    const email = match[0].toLowerCase();
    const [local, domain] = email.split('@');
    if (!local || !domain) continue;
    if (IGNORED_EMAIL_LOCAL.test(local) || IGNORED_EMAIL_DOMAINS.test(domain)) continue;
    if (/\.(png|jpe?g|gif|svg|webp)$/i.test(domain)) continue;
    emailSet.add(email);
  }

  const phoneSet = new Set();
  const phones = [];
  for (const match of raw.matchAll(PHONE_RE)) {
    const display = match[0].trim();
    const digits = display.replace(/\D/g, '');
    // Require 10-15 digits and avoid matching plain years/salaries like 20252026
    if (digits.length < 10 || digits.length > 15) continue;
    if (/^(19|20)\d{2}/.test(digits) && digits.length === 10 && !display.startsWith('+')) continue;
    if (phoneSet.has(digits)) continue;
    phoneSet.add(digits);
    phones.push({ display, digits });
  }

  return {
    emails: [...emailSet],
    phones,
  };
}

// A generic introduction with the resume attached. It never uses page titles or job details,
// so text such as "Search | LinkedIn" cannot leak into the email.
export function buildOutreachDraft({ profile } = {}) {
  const name = profile?.contact?.fullName || '';
  const years = profile?.yearsOfExperience ? ` I have ${profile.yearsOfExperience}+ years of experience.` : '';

  const subject = name ? `Introduction - ${name}` : 'Introduction and resume';

  const lines = [
    'Hi,',
    '',
    `I hope you are doing well. I am ${name || 'a job seeker'} and I am looking for new opportunities.${years}`,
    '',
    'I have attached my resume for your review. I would be glad to connect if there is a suitable role.',
    '',
    'Best regards,',
    name || 'Applicant',
  ];

  return { subject, body: lines.join('\n') };
}

export function buildGmailComposeUrl({ to, subject, body }) {
  const params = new URLSearchParams({ view: 'cm', fs: '1', to, su: subject, body });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildMailtoUrl({ to, subject, body }) {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(to)}?${params.toString()}`;
}

export function buildWhatsAppUrl({ phoneDigits, text }) {
  const cleanDigits = String(phoneDigits || '').replace(/\D/g, '');
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(text || '')}`;
}
