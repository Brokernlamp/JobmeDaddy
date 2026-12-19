// Persists the applications you sent, for the selection-rate tracker. Stored locally in chrome.storage.local.
// Writes run one at a time, the same way learned-store.js does.
import { markApplied, removeApplication, setStatus } from '../core/selection.js';

const KEY = 'applications';
let pending = Promise.resolve();

export async function getApplications() {
  const { [KEY]: list = [] } = await chrome.storage.local.get(KEY);
  return list;
}

function update(change) {
  const run = pending.then(async () => {
    const { list, result } = change(await getApplications());
    await chrome.storage.local.set({ [KEY]: list });
    return result;
  });
  pending = run.catch(() => {});
  return run;
}

/** Records that the user submitted this application. Records nothing on the site itself. */
export function recordApplied(job, { score = null, label = null } = {}) {
  const now = Date.now();
  const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return update((list) => {
    const { list: next, entry } = markApplied(list, job, { id, now, score, label });
    return { list: next, result: entry };
  });
}

export function updateApplicationStatus(id, status) {
  return update((list) => ({ list: setStatus(list, id, status, Date.now()) }));
}

export function deleteApplication(id) {
  return update((list) => ({ list: removeApplication(list, id) }));
}
