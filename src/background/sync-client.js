// Runs ONLY inside the background service worker.
// Content scripts injected into job portals never have access to sync tokens.
import { getProfile, getResumeFile, saveProfile } from '../shared/storage.js';
import { getApplications } from '../shared/applications-store.js';
import { getLearnedFields } from '../shared/learned-store.js';
import { getOutreachLogs } from '../shared/outreach-store.js';
import {
  clearSyncAuth,
  getSyncAuth,
  getSyncState,
  saveSyncAuth,
  saveSyncState,
} from '../shared/sync-store.js';
import {
  fromSyncApplication,
  fromSyncLearned,
  fromSyncOutreach,
  toSyncApplication,
  toSyncLearned,
  toSyncOutreach,
  toSyncResume,
} from '../core/sync.js';

const DEFAULT_WEB_URL = 'http://localhost:3000';

function cleanBaseUrl(url) {
  return String(url || DEFAULT_WEB_URL).trim().replace(/\/+$/, '');
}

async function postJson(url, body, accessToken = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function getPublicSyncInfo() {
  const [auth, state] = await Promise.all([getSyncAuth(), getSyncState()]);
  return {
    linked: Boolean(auth?.refreshToken),
    userEmail: auth?.userEmail || '',
    webBaseUrl: auth?.webBaseUrl || DEFAULT_WEB_URL,
    ...state,
  };
}

export async function linkWithCode({ webBaseUrl, code }) {
  const baseUrl = cleanBaseUrl(webBaseUrl);
  const data = await postJson(`${baseUrl}/api/extension/exchange`, {
    code,
    deviceLabel: 'Chrome Extension',
  });
  await saveSyncAuth({
    webBaseUrl: baseUrl,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    expiresAt: data.expiresAt,
    userEmail: data.user?.email || '',
  });
  await saveSyncState({ lastSyncedAt: null, offline: false, error: null, syncing: false });
  return getPublicSyncInfo();
}

async function refreshAccessToken(auth) {
  const data = await postJson(`${auth.webBaseUrl}/api/extension/refresh`, {
    refreshToken: auth.refreshToken,
  });
  const nextAuth = {
    ...auth,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    expiresAt: data.expiresAt,
  };
  await saveSyncAuth(nextAuth);
  return nextAuth;
}

async function getValidAuth() {
  let auth = await getSyncAuth();
  if (!auth?.refreshToken) throw new Error('Extension is not linked to an account.');
  const expMs = auth.expiresAt ? new Date(auth.expiresAt).getTime() : 0;
  if (!auth.accessToken || expMs - Date.now() < 60_000) {
    auth = await refreshAccessToken(auth);
  }
  return auth;
}

export async function syncNow() {
  const authCheck = await getSyncAuth();
  if (!authCheck?.refreshToken) {
    return getPublicSyncInfo();
  }

  await saveSyncState({ ...(await getSyncState()), syncing: true, error: null });

  try {
    let auth = await getValidAuth();
    const [profile, resumeFile, applications, learnedFields, outreachLogs] = await Promise.all([
      getProfile(),
      getResumeFile(),
      getApplications(),
      getLearnedFields(),
      getOutreachLogs(),
    ]);

    const payload = {
      resumeProfiles: toSyncResume(profile, resumeFile),
      applications: applications.map(toSyncApplication),
      learnedAnswers: learnedFields.map(toSyncLearned),
      outreachLogs: outreachLogs.map(toSyncOutreach),
    };

    let data;
    try {
      data = await postJson(`${auth.webBaseUrl}/api/sync`, payload, auth.accessToken);
    } catch (err) {
      if (err.status === 401) {
        auth = await refreshAccessToken(auth);
        data = await postJson(`${auth.webBaseUrl}/api/sync`, payload, auth.accessToken);
      } else {
        throw err;
      }
    }

    const syncedApps = (data.applications || []).filter((a) => !a.deletedAt).map(fromSyncApplication);
    const syncedLearned = (data.learnedAnswers || []).filter((l) => !l.deletedAt).map(fromSyncLearned);
    const syncedOutreach = (data.outreachLogs || []).filter((o) => !o.deletedAt).map(fromSyncOutreach);

    await chrome.storage.local.set({
      applications: syncedApps,
      learnedFields: syncedLearned,
      outreachLogs: syncedOutreach,
    });

    const remoteDefaultResume = (data.resumeProfiles || []).find((r) => !r.deletedAt && r.isDefault)
      || (data.resumeProfiles || []).find((r) => !r.deletedAt);
    if (remoteDefaultResume?.parsedJson && Object.keys(remoteDefaultResume.parsedJson).length > 0) {
      await saveProfile({
        ...remoteDefaultResume.parsedJson,
        clientId: remoteDefaultResume.clientId,
        label: remoteDefaultResume.label,
        updatedAt: remoteDefaultResume.updatedAt,
      });
    }

    await saveSyncState({
      lastSyncedAt: data.syncedAt || Date.now(),
      offline: false,
      error: null,
      syncing: false,
    });
  } catch (err) {
    const isNetwork = err instanceof TypeError || /fetch|network|failed to fetch/i.test(err.message || '');
    await saveSyncState({
      ...(await getSyncState()),
      syncing: false,
      offline: isNetwork,
      error: isNetwork ? null : err.message || 'Sync failed',
    });
    if (!isNetwork && err.status === 401) {
      await clearSyncAuth();
    }
  }

  return getPublicSyncInfo();
}

export async function signOutExtension({ everywhere = false } = {}) {
  const auth = await getSyncAuth();
  if (auth?.refreshToken) {
    try {
      const valid = await getValidAuth();
      await postJson(`${valid.webBaseUrl}/api/extension/signout`, { everywhere }, valid.accessToken);
    } catch {
      // Clear local credentials even if server is unreachable.
    }
  }
  await clearSyncAuth();
  return getPublicSyncInfo();
}
