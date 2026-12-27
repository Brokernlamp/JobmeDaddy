// Runs ONLY inside the background service worker.
// Keeps the user's Gemini API key out of job portal content scripts.
import { getActiveAiConfig, getAutofillAiCache, saveAutofillAiCache } from '../shared/storage.js';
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
import { buildAgentPlanPrompt, parseAgentPlan } from '../core/agent-loop.js';
import { buildScreenAutofillPrompt, parseScreenAutofillPlan } from '../core/screen-autofill.js';
import { buildResumeLearningMessages } from '../core/resume-learning-prompt.js';
import { parseKnowledgeJson } from '../core/resume-knowledge.js';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = 'nvidia/nemotron-3.5-super-vl:free';

function formatGeminiError(error) {
  const status = Number(error?.status) || 0;
  const detail = `${error?.providerStatus || ''} ${error?.message || ''}`.toLowerCase();
  if (error?.name === 'AbortError') return 'Gemini timed out. Check your connection and try again.';
  if (error?.code === 'EMPTY_RESPONSE') return 'Gemini returned an empty response. Retry or complete these fields manually.';
  if (status === 429 || /resource_exhausted|quota|rate.?limit/.test(detail)) {
    return 'Gemini usage limit reached. Check your Google AI Studio quota, wait, then retry.';
  }
  if (status === 401 || /api key.{0,40}(invalid|not valid)|invalid api key|api_key_invalid/.test(detail)) {
    return 'Gemini rejected the API key. Check the key and its Gemini API access in Options, then retry.';
  }
  if (status === 403 || /permission_denied|forbidden/.test(detail)) {
    return 'Gemini access was denied. Check the API key restrictions and Gemini API access in Google AI Studio, then retry.';
  }
  if (status >= 500) return `Gemini is temporarily unavailable (HTTP ${status}). Try again shortly.`;
  if (error instanceof TypeError || /failed to fetch|network error|fetch failed/.test(detail)) {
    return "Couldn't reach Gemini. Check your internet connection and retry.";
  }
  if (status === 400) return 'Gemini rejected the request. Check the API key access, then try again.';
  return 'Gemini could not complete the request. Check API access and retry, or complete these fields manually.';
}

// `image` is optional: { mimeType, data } with base64 data. The image goes before the prompt text.
async function callGemini(apiKey, prompt, timeoutMs = 6500, maxOutputTokens = 512, image = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const parts = image ? [{ inline_data: { mime_type: image.mimeType, data: image.data } }, { text: prompt }] : [{ text: prompt }];
  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0.1, maxOutputTokens },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data?.error?.message || `Gemini API error (${res.status})`);
      error.status = res.status;
      error.providerStatus = data?.error?.status || '';
      throw error;
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!String(text).trim()) {
      const error = new Error('Gemini returned no text.');
      error.code = 'EMPTY_RESPONSE';
      throw error;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenRouter(apiKey, prompt, timeoutMs = 10000, maxOutputTokens = 512, image = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const content = image
    ? [
        { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.data}` } },
        { type: 'text', text: prompt },
      ]
    : prompt;
  try {
    const res = await fetch(OPENROUTER_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-Title': 'JobMeDaddy',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [{ role: 'user', content }],
        temperature: 0.1,
        max_tokens: maxOutputTokens,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data?.error?.message || `OpenRouter API error (${res.status})`);
      error.status = res.status;
      throw error;
    }
    const text = data?.choices?.[0]?.message?.content || '';
    if (!String(text).trim()) {
      const error = new Error('OpenRouter returned no text.');
      error.code = 'EMPTY_RESPONSE';
      throw error;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callAi(config, prompt, timeoutMs = 6500, maxOutputTokens = 512, image = null) {
  if (config.provider === 'openrouter') {
    return callOpenRouter(config.apiKey, prompt, Math.max(timeoutMs, 10000), maxOutputTokens, image);
  }
  return callGemini(config.apiKey, prompt, timeoutMs, maxOutputTokens, image);
}

export async function planAgentActions({ observation, profile, job, learned = [] }) {
  const config = await getActiveAiConfig();
  if (!config.apiKey) return { actions: [], usedAi: false };
  const prompt = buildAgentPlanPrompt({ observation, profile, job, learned });
  const text = await callAi(config, prompt, 10000, 1024);
  return { actions: parseAgentPlan(text, { learned }), usedAi: true };
}

export async function planScreenAutofillStep({ profile, job, step, history, screenshot, targets = [] }) {
  const config = await getActiveAiConfig();
  if (!config.apiKey) throw new Error('Add your AI API key in Options to use screen autofill.');
  const prompt = buildScreenAutofillPrompt({ profile, job, step, history, targets });
  const text = await callAi(config, prompt, 30000, 1024, { mimeType: 'image/jpeg', data: screenshot });
  return parseScreenAutofillPlan(text);
}

export async function generateLinkedInQueries(profile) {
  const config = await getActiveAiConfig();
  const apiKey = config.apiKey;
  if (!apiKey) {
    const filters = { ...fallbackMarketProfile(profile), usedAi: false, updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  }

  try {
    const raw = await callAi(config, buildQueriesPrompt(profile));
    const parsed = parseMarketFiltersResponse(raw, profile);
    const filters = { ...parsed, usedAi: true, updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  } catch (err) {
    const filters = { ...fallbackMarketProfile(profile), usedAi: false, error: formatGeminiError(err), updatedAt: Date.now() };
    await saveMarketFilters(filters);
    return filters;
  }
}

export async function resolveAutofillField({ profile, job, field, learned = [] }) {
  const config = await getActiveAiConfig();
  const apiKey = config.apiKey;
  if (!apiKey) {
    return {
      answer: '',
      usedAi: false,
      error: 'No Gemini API key is configured. Add one with Apply > Set API key or in Options.',
    };
  }
  try {
    const raw = await callAi(config, buildAutofillAnswerPrompt({ profile, job, field, learned }), 5500, 256);
    return { answer: parseAutofillAnswer(raw), usedAi: true };
  } catch (error) {
    return { answer: '', usedAi: false, error: formatGeminiError(error) };
  }
}

/**
 * Turns resume text into the structured knowledge record. Returns null when no key is set or the output is not valid JSON,
 * so the caller keeps the regex profile.
 */
export async function extractResumeKnowledge(resumeText) {
  const config = await getActiveAiConfig();
  if (!config.apiKey) return null;
  const { system, user } = buildResumeLearningMessages(resumeText);
  try {
    const raw = await callAi(config, `${system}\n\n${user}`, 25000, 3000);
    return parseKnowledgeJson(raw);
  } catch {
    return null;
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

  const config = await getActiveAiConfig();
  const apiKey = config.apiKey;
  if (!apiKey) {
    return {
      answers,
      usedAi: false,
      fromCache,
      error: 'No Gemini API key is configured. Add one with Apply > Set API key or in Options.',
    };
  }

  try {
    const raw = await callAi(
      config,
      buildAutofillBatchPrompt({ profile, job, fields: unresolved, learned }),
      6500,
      Math.min(2048, Math.max(512, unresolved.length * 100)),
    );
    const parsed = parseAutofillBatchAnswer(raw, { learned });
    const validAnswers = {};
    for (const [id, answer] of Object.entries(parsed)) {
      if (!unresolved.some((item) => item.id === id) || !answer) continue;
      answers[id] = answer;
      validAnswers[id] = answer;
    }
    return { answers, usedAi: Object.keys(validAnswers).length > 0, fromCache };
  } catch (error) {
    return { answers, usedAi: false, fromCache, error: formatGeminiError(error) };
  }
}

/** AI answers are cached only after the content script confirms the page accepted them. */
export async function cacheVerifiedAutofillAnswers(entries = []) {
  const now = Date.now();
  const cache = await getAutofillAiCache();
  const valid = Object.entries(cache)
    .filter(([, entry]) => Number(entry?.updatedAt || 0) + 1000 * 60 * 60 * 24 * 90 > now)
    .sort(([, a], [, b]) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
    .slice(0, 500);
  const next = Object.fromEntries(valid);
  let saved = 0;

  for (const entry of (Array.isArray(entries) ? entries : []).slice(0, 20)) {
    const field = entry?.field;
    const answer = String(entry?.answer || '').trim();
    const key = normalizeAutofillCacheKey(field);
    if (!key || !answer) continue;
    next[key] = { answer, updatedAt: now };
    saved += 1;
  }
  if (saved) {
    const bounded = Object.fromEntries(
      Object.entries(next)
        .sort(([, a], [, b]) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
        .slice(0, 500),
    );
    await saveAutofillAiCache(bounded);
  }
  return { saved };
}

export async function deleteAutofillAiCacheEntries(fields = []) {
  const cache = await getAutofillAiCache();
  let removed = 0;
  for (const field of (Array.isArray(fields) ? fields : []).slice(0, 20)) {
    const key = normalizeAutofillCacheKey(field);
    if (key && Object.hasOwn(cache, key)) {
      delete cache[key];
      removed += 1;
    }
  }
  if (removed) await saveAutofillAiCache(cache);
  return { removed };
}
