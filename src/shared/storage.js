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

const LISTING_FILTER_KEY = 'listingFilter';
const NO_FILTER = { minScore: 0, hideApplied: false };

/** The search-results filter the user last chose. Kept across pages so it applies again on the next results page. */
export async function getListingFilter() {
  const { [LISTING_FILTER_KEY]: filter = NO_FILTER } = await chrome.storage.local.get(LISTING_FILTER_KEY);
  return { ...NO_FILTER, ...filter };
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
