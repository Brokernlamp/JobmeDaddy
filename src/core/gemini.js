// Pure helpers for Gemini-driven LinkedIn hiring search queries and cold-email drafting.
// No DOM or chrome access, so it runs under Node tests.

export function buildLinkedInContentSearchUrl(query) {
  const clean = String(query || '').trim();
  const params = new URLSearchParams({
    keywords: clean,
    sortBy: '"date_posted"',
  });
  return `https://www.linkedin.com/search/results/content/?${params.toString()}`;
}

export function buildCustomLinkedInQuery({ keywords = '', workMode = '', contactType = 'email' } = {}) {
  const parts = [String(keywords || '').trim()];
  if (workMode) parts.push(String(workMode).trim());
  if (contactType === 'email') parts.push('hiring email');
  else if (contactType === 'whatsapp') parts.push('hiring whatsapp');
  else parts.push('hiring');
  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function fallbackLinkedInQueries(profile) {
  const role = profile?.experience?.[0]?.title?.trim() || '';
  const skills = Array.isArray(profile?.skills) ? profile.skills.slice(0, 4) : [];
  const queries = [];

  if (role) queries.push(`${role} hiring email`);
  if (skills[0]) queries.push(`${skills[0]} hiring email`);
  if (skills.length >= 2) queries.push(`${skills[0]} ${skills[1]} hiring`);
  if (role && skills[0]) queries.push(`${role} ${skills[0]} remote hiring`);

  const unique = [...new Set(queries.map((q) => q.trim()).filter(Boolean))];
  return unique.length > 0 ? unique.slice(0, 4) : ['software engineer hiring email', 'developer hiring remote'];
}

export function fallbackMarketProfile(profile) {
  const roleTitle = profile?.experience?.[0]?.title?.trim() || 'Software Engineer';
  const years = Number(profile?.yearsOfExperience);
  const experienceLevel =
    Number.isFinite(years) && years >= 5 ? 'senior' : Number.isFinite(years) && years >= 2 ? 'mid' : 'entry';
  return {
    roleTitle,
    experienceLevel,
    workMode: 'remote',
    queries: fallbackLinkedInQueries(profile),
  };
}

export function buildQueriesPrompt(profile) {
  const role = profile?.experience?.[0]?.title || 'Software Engineer';
  const skills = (profile?.skills || []).slice(0, 12).join(', ');
  const years = profile?.yearsOfExperience ?? '';
  return [
    'Analyze this CV and pick real market job-profile search filters for LinkedIn hiring posts (where recruiters post emails or WhatsApp numbers).',
    'Return ONLY valid JSON with shape: {"roleTitle":"...","experienceLevel":"entry|mid|senior","workMode":"remote|hybrid|onsite|any","queries":["...","...","...","..."]}.',
    `Candidate role: ${role}`,
    years !== '' ? `Experience: ${years} years` : '',
    skills ? `Top skills: ${skills}` : '',
    'Each query must be 2-5 words and include "hiring" or "hiring email".',
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseMarketFiltersResponse(rawText, profile) {
  const fallback = fallbackMarketProfile(profile);
  const text = String(rawText || '').trim();
  const objMatch = text.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      const parsed = JSON.parse(objMatch[0]);
      if (parsed && Array.isArray(parsed.queries) && parsed.queries.length > 0) {
        return {
          roleTitle: String(parsed.roleTitle || fallback.roleTitle).trim(),
          experienceLevel: String(parsed.experienceLevel || fallback.experienceLevel).trim(),
          workMode: String(parsed.workMode || fallback.workMode).trim(),
          queries: parsed.queries.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 5),
        };
      }
    } catch {
      // Fall through to array/line parsing.
    }
  }
  return {
    ...fallback,
    queries: parseQueriesResponse(rawText, profile),
  };
}

export function parseQueriesResponse(rawText, profile) {
  const text = String(rawText || '').trim();
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed)) {
        const clean = parsed.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 5);
        if (clean.length > 0) return clean;
      }
    } catch {
      // Fall through to line parsing.
    }
  }
  const lines = text
    .split('\n')
    .map((line) => line.replace(/^[-*\d.)\s"]+|["\s]+$/g, '').trim())
    .filter((line) => line.length >= 4 && line.length <= 70)
    .slice(0, 5);
  return lines.length > 0 ? lines : fallbackLinkedInQueries(profile);
}

export function buildColdEmailPrompt({ profile, postText, roleTitle, company, matchedSkills = [] }) {
  const name = profile?.contact?.fullName || 'Candidate';
  const years = profile?.yearsOfExperience ? `${profile.yearsOfExperience} years` : '';
  const skills = (matchedSkills.length > 0 ? matchedSkills : profile?.skills || []).slice(0, 8).join(', ');
  const summary = (profile?.summary || '').slice(0, 300);

  return [
    'Write a short, high-converting cold application email tailored specifically to this contact and hiring post.',
    'Return ONLY valid JSON with keys "subject" and "body".',
    'Rules: 50-80 words max, natural human tone, mention 2-3 matching skills from the candidate, end with a clear 1-line call to action and mention the attached resume. No buzzwords or fluff.',
    `Candidate: ${name}${years ? `, ${years} experience` : ''}`,
    skills ? `Relevant skills: ${skills}` : '',
    summary ? `Summary: ${summary}` : '',
    roleTitle ? `Target role: ${roleTitle}` : '',
    company ? `Contact / Company: ${company}` : '',
    `Hiring post:\n${String(postText || '').slice(0, 900)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseColdEmailResponse(rawText, fallback) {
  const text = String(rawText || '').trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.subject && parsed?.body) {
        return { subject: String(parsed.subject).trim(), body: String(parsed.body).trim() };
      }
    } catch {
      // Fall through to fallback.
    }
  }
  return fallback;
}
