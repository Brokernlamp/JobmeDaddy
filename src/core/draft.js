// Builds an editable first-draft answer to "Why do you want to work here?" questions.
// The user always reviews it; it is never submitted automatically.
export function draftWhyUs({ companyName, jobTitle, profile }) {
  const company = (companyName || '').trim() || 'your company';
  const title = (jobTitle || '').trim();
  const role = title ? `the ${title} position` : 'this role';
  const topSkills = (profile.detectedSkills || []).slice(0, 3);
  const latest = (Array.isArray(profile.experience) ? profile.experience : [])[0];
  const years = profile.yearsOfExperience;

  const parts = [];
  parts.push(`I'm excited about ${role} at ${company}.`);

  const background = [];
  if (years) background.push(`${Math.round(years)} years of experience`);
  if (topSkills.length) background.push(`hands-on work with ${topSkills.join(', ')}`);
  if (background.length) parts.push(`I bring ${background.join(' and ')}.`);

  if (latest && latest.title) {
    const from = latest.company ? ` at ${latest.company}` : '';
    parts.push(`In my current role as ${latest.title}${from}, I have delivered work that I can translate directly to this team.`);
  }

  parts.push(`I'd welcome the chance to contribute to ${company}.`);
  return parts.join(' ');
}
