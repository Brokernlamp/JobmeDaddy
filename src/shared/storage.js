// Local-only storage. Resume data never leaves the browser.
const PROFILE_KEY = 'profile';
const RESUME_KEY = 'resumeFile';

export async function getProfile() {
  const { [PROFILE_KEY]: profile = null } = await chrome.storage.local.get(PROFILE_KEY);
  return profile;
}

export async function saveProfile(profile) {
  await chrome.storage.local.set({ [PROFILE_KEY]: profile });
}

import { DEFAULT_LISTING_FILTER } from '../core/listing-filter.js';

const LISTING_FILTER_KEY = 'listingFilter';

/** The search-results filter the user last chose. Kept across pages so it applies again on the next results page. */
export async function getListingFilter() {
  const { [LISTING_FILTER_KEY]: filter = DEFAULT_LISTING_FILTER } = await chrome.storage.local.get(LISTING_FILTER_KEY);
  return { ...DEFAULT_LISTING_FILTER, ...filter };
}

export async function saveListingFilter(filter) {
  await chrome.storage.local.set({ [LISTING_FILTER_KEY]: filter });
}

/** @returns {Promise<{name: string, type: string, base64: string} | null>} */
export async function getResumeFile() {
  const { [RESUME_KEY]: file = null } = await chrome.storage.local.get(RESUME_KEY);
  return file;
}

export async function saveResumeFile(file) {
  await chrome.storage.local.set({ [RESUME_KEY]: file });
}

export async function clearResume() {
  await chrome.storage.local.remove([PROFILE_KEY, RESUME_KEY]);
}

const GEMINI_KEY = 'geminiApiKey';
const OPENROUTER_KEY = 'openrouterApiKey';
const AI_PROVIDER_KEY = 'aiProvider';

export async function getGeminiApiKey() {
  const { [GEMINI_KEY]: key = '' } = await chrome.storage.local.get(GEMINI_KEY);
  return String(key || '').trim();
}

export async function saveGeminiApiKey(key) {
  const clean = String(key || '').trim();
  if (!clean) {
    await chrome.storage.local.remove(GEMINI_KEY);
    return;
  }
  await chrome.storage.local.set({ [GEMINI_KEY]: clean });
}

export async function getOpenRouterApiKey() {
  const { [OPENROUTER_KEY]: key = '' } = await chrome.storage.local.get(OPENROUTER_KEY);
  return String(key || '').trim();
}

export async function saveOpenRouterApiKey(key) {
  const clean = String(key || '').trim();
  if (!clean) {
    await chrome.storage.local.remove(OPENROUTER_KEY);
    return;
  }
  await chrome.storage.local.set({ [OPENROUTER_KEY]: clean });
}

export async function getAiProvider() {
  const { [AI_PROVIDER_KEY]: provider = 'gemini' } = await chrome.storage.local.get(AI_PROVIDER_KEY);
  return provider === 'openrouter' ? 'openrouter' : 'gemini';
}

export async function saveAiProvider(provider) {
  await chrome.storage.local.set({ [AI_PROVIDER_KEY]: provider === 'openrouter' ? 'openrouter' : 'gemini' });
}

export async function getActiveAiConfig() {
  const [provider, geminiKey, openrouterKey] = await Promise.all([
    getAiProvider(),
    getGeminiApiKey(),
    getOpenRouterApiKey(),
  ]);
  if (provider === 'openrouter') return { provider: 'openrouter', apiKey: openrouterKey };
  return { provider: 'gemini', apiKey: geminiKey };
}

const AUTOFILL_AI_CACHE_KEY = 'autofillAiCache';

export async function getAutofillAiCache() {
  const { [AUTOFILL_AI_CACHE_KEY]: cache = {} } =
    await chrome.storage.local.get(AUTOFILL_AI_CACHE_KEY);
  return cache && typeof cache === 'object' ? cache : {};
}

export async function saveAutofillAiCache(cache) {
  await chrome.storage.local.set({ [AUTOFILL_AI_CACHE_KEY]: cache || {} });
}

/** Reads a File into base64 without building one huge string per byte. */
export async function fileToBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
