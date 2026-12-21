// Persists learned form answers in chrome.storage.local, separate from the resume profile.
// Writes run one at a time so captures from the same page do not overwrite each other.
import { confirmEntry, editEntry, markUsed, removeEntry, upsertLearned } from '../core/learned.js';

const KEY = 'learnedFields';
let pending = Promise.resolve();

export async function getLearnedFields() {
  if (!globalThis.chrome?.storage?.local?.get) {
    if (globalThis.chrome?.runtime?.sendMessage) {
      const response = await chrome.runtime.sendMessage({ type: 'GET_LEARNED_FIELDS' });
      return Array.isArray(response?.learned) ? response.learned : [];
    }
    return [];
  }
  try {
    const { [KEY]: list = [] } = await chrome.storage.local.get(KEY);
    return Array.isArray(list) ? list : [];
  } catch {
    if (globalThis.chrome?.runtime?.sendMessage) {
      const response = await chrome.runtime.sendMessage({ type: 'GET_LEARNED_FIELDS' });
      return Array.isArray(response?.learned) ? response.learned : [];
    }
    return [];
  }
}

function update(change) {
  const run = pending.then(async () => {
    const { list, result } = change(await getLearnedFields());
    if (!globalThis.chrome?.storage?.local?.set) {
      if (globalThis.chrome?.runtime?.sendMessage) {
        return result;
      }
      throw new Error('Chrome storage is unavailable.');
    }
    await chrome.storage.local.set({ [KEY]: list });
    return result;
  });
  pending = run.catch(() => {});
  return run;
}

/** @returns {Promise<object>} the stored entry after the update */
export function recordLearnedValue({ fingerprint, value, label, site }) {
  if (typeof document !== 'undefined' && globalThis.chrome?.runtime?.sendMessage) {
    return chrome.runtime.sendMessage({
      type: 'RECORD_LEARNED_FIELD',
      fingerprint,
      value,
      label,
      site,
    }).then((response) => {
      if (response?.error) throw new Error(response.error);
      return response?.entry || null;
    });
  }
  if (!globalThis.chrome?.storage?.local?.get || !globalThis.chrome?.storage?.local?.set) {
    if (!globalThis.chrome?.runtime?.sendMessage) return Promise.reject(new Error('Chrome storage is unavailable.'));
    return chrome.runtime.sendMessage({
      type: 'RECORD_LEARNED_FIELD',
      fingerprint,
      value,
      label,
      site,
    }).then((response) => {
      if (response?.error) throw new Error(response.error);
      return response?.entry || null;
    });
  }
  const now = Date.now();
  const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return update((list) => {
    const { list: next, entry } = upsertLearned(list, { fingerprint, value, label, site, id, now });
    return { list: next, result: entry };
  });
}

export function confirmLearned(id) {
  if (typeof document !== 'undefined' && globalThis.chrome?.runtime?.sendMessage) {
    return chrome.runtime.sendMessage({ type: 'CONFIRM_LEARNED_FIELD', id });
  }
  if (!globalThis.chrome?.storage?.local?.set) return Promise.resolve([]);
  return update((list) => ({ list: confirmEntry(list, id, Date.now()) }));
}

export function editLearned(id, value) {
  if (typeof document !== 'undefined' && globalThis.chrome?.runtime?.sendMessage) {
    return chrome.runtime.sendMessage({ type: 'EDIT_LEARNED_FIELD', id, value });
  }
  if (!globalThis.chrome?.storage?.local?.set) return Promise.resolve([]);
  return update((list) => ({ list: editEntry(list, id, value, Date.now()) }));
}

export function deleteLearned(id) {
  if (typeof document !== 'undefined' && globalThis.chrome?.runtime?.sendMessage) {
    return chrome.runtime.sendMessage({ type: 'DELETE_LEARNED_FIELD', id });
  }
  if (!globalThis.chrome?.storage?.local?.set) return Promise.resolve([]);
  return update((list) => ({ list: removeEntry(list, id) }));
}

export function markLearnedUsed(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return Promise.resolve();
  if (typeof document !== 'undefined' && globalThis.chrome?.runtime?.sendMessage) {
    return chrome.runtime.sendMessage({ type: 'MARK_LEARNED_FIELDS_USED', ids });
  }
  if (!globalThis.chrome?.storage?.local?.set) return Promise.resolve([]);
  return update((list) => ({ list: markUsed(list, ids, Date.now()) }));
}
