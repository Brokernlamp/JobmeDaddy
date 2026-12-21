// Runs ONLY inside the background service worker.
// Keeps the user's Gemini API key out of job portal content scripts.
import { getAutofillAiCache, getGeminiApiKey, saveAutofillAiCache } from '../shared/storage.js';
import { saveMarketFilters } from '../shared/outreach-store.js';
import {
  buildQueriesPrompt,
  fallbackMarketProfile,
  parseMarketFiltersResponse,
} from '../core/gemini.js';
import {
  buildAutofillAnswerPrompt,
  buildAutofillBatchPrompt,
  normalizeAutofillCacheKey,
  parseAutofillAnswer,
  parseAutofillBatchAnswer,
} from '../core/autofill-ai.js';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

async function callGemini(apiKey, prompt, timeoutMs = 6500, maxOutputTokens = 512) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
    }
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } finally {
    clearTimeout(timer);
  }
}

export async function generateLinkedInQueries(profile) {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) {
    const filters = { ...fallbackMarketProfile(profile), usedAi: false, updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  }

  try {
    const raw = await callGemini(apiKey, buildQueriesPrompt(profile));
    const parsed = parseMarketFiltersResponse(raw, profile);
    const filters = { ...parsed, usedAi: true, updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  } catch (err) {
    const filters = { ...fallbackMarketProfile(profile), usedAi: false, error: err.message, updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  }
}

export async function resolveAutofillField({ profile, job, field, learned = [] }) {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) return { answer: '', usedAi: false };
  try {
    const raw = await callGemini(apiKey, buildAutofillAnswerPrompt({ profile, job, field, learned }), 5500, 256);
    return { answer: parseAutofillAnswer(raw), usedAi: true };
  } catch {
    return { answer: '', usedAi: false };
  }
}

export async function resolveAutofillFields({ profile, job, fields = [], learned = [] }) {
  const usable = (Array.isArray(fields) ? fields : []).slice(0, 20);
  if (!usable.length) return { answers: {}, usedAi: false, fromCache: 0 };

  const cache = await getAutofillAiCache();
  const now = Date.now();
  const answers = {};
  let fromCache = 0;
  const unresolved = [];

  for (const field of usable) {
    const key = normalizeAutofillCacheKey(field);
    if (!key) continue;
    const cached = cache[key];
    if (cached?.answer && Number(cached.updatedAt || 0) + 1000 * 60 * 60 * 24 * 90 > now) {
      answers[field.id] = cached.answer;
      fromCache += 1;
    } else {
      unresolved.push(field);
    }
  }

  if (!unresolved.length) return { answers, usedAi: false, fromCache };

  const apiKey = await getGeminiApiKey();
  if (!apiKey) return { answers, usedAi: false, fromCache };

  try {
    const raw = await callGemini(
      apiKey,
      buildAutofillBatchPrompt({ profile, job, fields: unresolved, learned }),
      6500,
      256,
    );
    const parsed = parseAutofillBatchAnswer(raw);
    for (const [id, answer] of Object.entries(parsed)) {
      const field = unresolved.find((item) => item.id === id);
      if (!field || !answer) continue;
      answers[id] = answer;
      const key = normalizeAutofillCacheKey(field);
      if (key) cache[key] = { answer, updatedAt: now };
    }
    await saveAutofillAiCache(cache);
    return { answers, usedAi: Object.keys(parsed).length > 0, fromCache };
  } catch {
    return { answers, usedAi: false, fromCache };
  }
}
