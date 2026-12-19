// Sync auth and state live strictly in chrome.storage.local (never chrome.storage.sync).
const SYNC_AUTH_KEY = 'syncAuth';
const SYNC_STATE_KEY = 'syncState';

export async function getSyncAuth() {
  const { [SYNC_AUTH_KEY]: auth = null } = await chrome.storage.local.get(SYNC_AUTH_KEY);
  return auth;
}

export async function saveSyncAuth(auth) {
  await chrome.storage.local.set({ [SYNC_AUTH_KEY]: auth });
}

export async function clearSyncAuth() {
  await chrome.storage.local.remove([SYNC_AUTH_KEY, SYNC_STATE_KEY]);
}

export async function getSyncState() {
  const { [SYNC_STATE_KEY]: state = null } = await chrome.storage.local.get(SYNC_STATE_KEY);
  return state || { lastSyncedAt: null, offline: false, error: null, syncing: false };
}

export async function saveSyncState(state) {
  await chrome.storage.local.set({ [SYNC_STATE_KEY]: state });
}
