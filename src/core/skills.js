// Skill vocabulary shared by resume parsing, job parsing, and matching.
// `category` drives "transferable" credit (e.g. GCP experience partly covers an AWS requirement).
// Practices such as Agile have no category, so they never get transferable credit.
// `ambiguousName` means the name is a common English word ("Go", "Express"), so free text only matches the aliases.

export const SKILL_CATALOG = [
  // Languages
  { name: 'JavaScript', category: 'language', aliases: ['js', 'ecmascript'] },
  { name: 'TypeScript', category: 'language', aliases: ['ts'] },
  { name: 'Python', category: 'language', aliases: [] },
  { name: 'Java', category: 'language', aliases: [] },
  { name: 'Go', category: 'language', aliases: ['golang'], ambiguousName: true },
  { name: 'Ruby', category: 'language', aliases: [] },
  { name: 'C++', category: 'language', aliases: ['cpp'] },
  { name: 'C#', category: 'language', aliases: ['csharp', 'c sharp'] },
  { name: 'Rust', category: 'language', aliases: [] },
  { name: 'PHP', category: 'language', aliases: [] },
  { name: 'Kotlin', category: 'language', aliases: [] },
  { name: 'Swift', category: 'language', aliases: [] },
  { name: 'Scala', category: 'language', aliases: [] },
  { name: 'SQL', category: 'database', aliases: [] },

  // Frontend
  { name: 'React', category: 'frontend', aliases: ['reactjs', 'react.js'] },
  { name: 'Angular', category: 'frontend', aliases: ['angularjs'] },
  { name: 'Vue', category: 'frontend', aliases: ['vue.js', 'vuejs'] },
  { name: 'Svelte', category: 'frontend', aliases: [] },
  { name: 'Next.js', category: 'frontend', aliases: ['nextjs', 'next js'] },
  { name: 'HTML', category: 'frontend', aliases: ['html5'] },
  { name: 'CSS', category: 'frontend', aliases: ['css3'] },
  { name: 'Tailwind CSS', category: 'frontend', aliases: ['tailwind'] },
  { name: 'Redux', category: 'frontend', aliases: [] },

  // Backend
  { name: 'Node.js', category: 'backend', aliases: ['node', 'nodejs', 'node js'] },
  { name: 'Express', category: 'backend', aliases: ['express.js', 'expressjs'], ambiguousName: true },
  { name: 'Django', category: 'backend', aliases: [] },
  { name: 'Flask', category: 'backend', aliases: [] },
  { name: 'FastAPI', category: 'backend', aliases: ['fast api'] },
  { name: 'Spring Boot', category: 'backend', aliases: ['spring', 'springboot', 'spring framework'] },
  { name: '.NET', category: 'backend', aliases: ['dotnet', 'asp.net'] },
  { name: 'Ruby on Rails', category: 'backend', aliases: ['rails', 'ror'] },
  { name: 'GraphQL', category: 'backend', aliases: [] },
  { name: 'REST APIs', category: 'backend', aliases: ['rest api', 'restful', 'rest apis'] },
  { name: 'Microservices', category: 'backend', aliases: ['microservice'] },

  // Databases
  { name: 'PostgreSQL', category: 'database', aliases: ['postgres', 'psql'] },
  { name: 'MySQL', category: 'database', aliases: [] },
  { name: 'MongoDB', category: 'database', aliases: ['mongo'] },
  { name: 'Redis', category: 'database', aliases: [] },
  { name: 'DynamoDB', category: 'database', aliases: [] },
  { name: 'SQL Server', category: 'database', aliases: ['mssql'] },
  { name: 'Elasticsearch', category: 'database', aliases: [] },
  { name: 'Snowflake', category: 'database', aliases: [] },

  // Cloud and infrastructure
  { name: 'AWS', category: 'cloud', aliases: ['amazon web services', 'amazon aws'] },
  { name: 'GCP', category: 'cloud', aliases: ['google cloud', 'google cloud platform'] },
  { name: 'Azure', category: 'cloud', aliases: ['microsoft azure'] },
  { name: 'Kubernetes', category: 'cloud', aliases: ['k8s'] },
  { name: 'Docker', category: 'cloud', aliases: [] },
  { name: 'Terraform', category: 'cloud', aliases: [] },

  // DevOps and tooling
  { name: 'CI/CD', category: 'devops', aliases: ['cicd', 'ci cd'] },
  { name: 'Jenkins', category: 'devops', aliases: [] },
  { name: 'GitHub Actions', category: 'devops', aliases: [] },
  { name: 'Git', category: 'devops', aliases: [] },
  { name: 'Linux', category: 'devops', aliases: [] },
  { name: 'Prometheus', category: 'devops', aliases: [] },
  { name: 'Grafana', category: 'devops', aliases: [] },

  // Data and AI
  { name: 'Machine Learning', category: 'data', aliases: ['ml'] },
  { name: 'Deep Learning', category: 'data', aliases: [] },
  { name: 'TensorFlow', category: 'data', aliases: [] },
  { name: 'PyTorch', category: 'data', aliases: [] },
  { name: 'Pandas', category: 'data', aliases: [] },
  { name: 'Spark', category: 'data', aliases: ['apache spark', 'pyspark'] },
  { name: 'Kafka', category: 'data', aliases: ['apache kafka'] },
  { name: 'Airflow', category: 'data', aliases: ['apache airflow'] },
  { name: 'Tableau', category: 'data', aliases: [] },
  { name: 'Power BI', category: 'data', aliases: ['powerbi'] },
  { name: 'LLM', category: 'data', aliases: ['llms', 'large language models'] },
  { name: 'Generative AI', category: 'data', aliases: ['genai', 'gen ai'] },

  // Mobile
  { name: 'iOS', category: 'mobile', aliases: [] },
  { name: 'Android', category: 'mobile', aliases: [] },
  { name: 'React Native', category: 'mobile', aliases: [] },
  { name: 'Flutter', category: 'mobile', aliases: [] },

  // Testing
  { name: 'Jest', category: 'testing', aliases: [] },
  { name: 'Pytest', category: 'testing', aliases: [] },
  { name: 'Selenium', category: 'testing', aliases: [] },
  { name: 'Cypress', category: 'testing', aliases: [] },
  { name: 'Playwright', category: 'testing', aliases: [] },

  // Practices and tools (no category, so no transferable credit)
  { name: 'Agile', category: null, aliases: [] },
  { name: 'Scrum', category: null, aliases: [] },
  { name: 'Jira', category: null, aliases: [] },
  { name: 'Figma', category: null, aliases: [] },
  { name: 'Test-Driven Development', category: null, aliases: ['tdd'] },
];

const BY_ALIAS = new Map();
const ENTRIES = SKILL_CATALOG.map((entry) => {
  const key = entry.name.toLowerCase();
  const normalized = { key, name: entry.name, category: entry.category };
  for (const alias of [entry.name, ...entry.aliases]) {
    BY_ALIAS.set(alias.toLowerCase(), normalized);
  }
  const textTerms = entry.ambiguousName ? entry.aliases : [entry.name, ...entry.aliases];
  const boundedPattern = textTerms
    .map((alias) => alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return {
    ...normalized,
    pattern: new RegExp(`(?<![a-z0-9+#])(?:${boundedPattern})(?![a-z0-9+#])`, 'i'),
  };
});

/** Maps a raw skill string such as "reactjs" or "Postgres" to a known skill, or a custom skill. */
export function canonicalSkill(raw) {
  const text = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!text) return null;
  const known = BY_ALIAS.get(text);
  if (known) return known;
  return { key: text, name: String(raw).trim(), category: null };
}

/** Finds every catalog skill mentioned in free text. Each skill appears once. */
export function extractSkills(text) {
  const haystack = ` ${String(text || '').toLowerCase()} `;
  const found = new Map();
  for (const entry of ENTRIES) {
    if (entry.pattern.test(haystack)) {
      found.set(entry.key, { key: entry.key, name: entry.name, category: entry.category });
    }
  }
  return [...found.values()];
}
