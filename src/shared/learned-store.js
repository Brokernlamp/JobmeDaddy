// Persists learned form answers in chrome.storage.local, separate from the resume profile.
// Writes run one at a time so captures from the same page do not overwrite each other.
import { confirmEntry, editEntry, markUsed, removeEntry, upsertLearned } from '../core/learned.js';

const KEY = 'learnedFields';
let pending = Promise.resolve();

export async function getLearnedFields() {
  const { [KEY]: list = [] } = await chrome.storage.local.get(KEY);
  return list;
}

function update(change) {
  const run = pending.then(async () => {
    const { list, result } = change(await getLearnedFields());
    await chrome.storage.local.set({ [KEY]: list });
    return result;
  });
  pending = run.catch(() => {});
  return run;
}

/** @returns {Promise<object>} the stored entry after the update */
export function recordLearnedValue({ fingerprint, value, label, site }) {
  const now = Date.now();
  const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return update((list) => {
    const { list: next, entry } = upsertLearned(list, { fingerprint, value, label, site, id, now });
    return { list: next, result: entry };
  });
}

export function confirmLearned(id) {
  return update((list) => ({ list: confirmEntry(list, id, Date.now()) }));
}

export function editLearned(id, value) {
  return update((list) => ({ list: editEntry(list, id, value, Date.now()) }));
}

export function deleteLearned(id) {
  return update((list) => ({ list: removeEntry(list, id) }));
}

export function markLearnedUsed(ids) {
  if (!ids.length) return Promise.resolve();
  return update((list) => ({ list: markUsed(list, ids, Date.now()) }));
}
