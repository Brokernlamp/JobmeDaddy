export function createAutofillReport() {
  return {
    success: [],
    failed: [],
    skipped: [],
    needsReview: [],
    filled: [],
    drafted: [],
    learned: [],
    learnedIds: [],
    chatFilled: [],
    chatReview: [],
    review: [],
    todo: [],
    aiErrors: [],
    aiUsed: false,
    aiCount: 0,
  };
}

export function initializeTodo(report, items) {
  const seen = new Set();
  report.todo = (items || []).filter((item) => {
    const key = `${String(item.label || 'Unlabeled').toLowerCase()}|${item.type || 'field'}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((item) => ({
    label: item.label || 'Unlabeled field',
    type: item.type || 'field',
    status: item.status || 'pending',
    reason: item.reason || '',
    page: Number(item.page) || 1,
  }));
  return report.todo;
}

let todoListener = null;

/** postMessage source used by content scripts to send checklist updates to the panel. */
export const AUTOFILL_PROGRESS_SOURCE = 'jmd-autofill-progress';

/** Sets the function that receives the checklist and the changed row after each status change. Pass null to stop. */
export function onTodoChange(listener) {
  todoListener = typeof listener === 'function' ? listener : null;
}

function updateTodo(report, label, status, reason = '') {
  if (!report.todo) return;
  const item = report.todo.find((entry) => entry.label === label);
  if (!item) return;
  item.status = status;
  item.reason = reason;
  todoListener?.(report.todo, item);
}

export function setTodoStatus(report, label, status, reason = '') {
  updateTodo(report, label, status, reason);
}

/** Ends a run: rows still marked as filling go back to pending, so none keep a spinner. */
export function settleTodo(report) {
  for (const item of report.todo || []) {
    if (item.status === 'filling') item.status = 'pending';
  }
  return report.todo;
}

export function addSuccess(report, label, status = 'SUCCESS') {
  report.success.push({ label: label || 'Unlabeled field', status });
  report.filled.push(label);
  setTodoStatus(report, label, 'success');
}

/** A field that could not be verified is shown as needs review, so the user checks it by hand. */
export function addFailed(report, label, reason = 'Could not verify the selected value') {
  report.failed.push({ label: label || 'Unlabeled field', status: 'FAILED', reason });
  setTodoStatus(report, label, 'needs_review', reason);
}

export function addSkipped(report, label, reason) {
  report.skipped.push({ label: label || 'Unlabeled field', reason });
  setTodoStatus(report, label, 'skipped', reason);
}

export function addNeedsReview(report, label, reason = 'Missing or ambiguous profile information') {
  report.needsReview.push({ label: label || 'Unlabeled field', status: 'NEEDS_REVIEW', reason });
  report.review.push(label);
  setTodoStatus(report, label, 'needs_review', reason);
}

export function mergeAutofillReports(reports) {
  const merged = createAutofillReport();
  for (const report of reports) {
    for (const key of Object.keys(merged)) {
      if (key !== 'todo' && Array.isArray(report?.[key])) merged[key].push(...report[key]);
    }
    if (Array.isArray(report?.todo)) merged.todo.push(...report.todo);
    if (report?.aiUsed) merged.aiUsed = true;
    merged.aiCount += Number(report?.aiCount || 0);
  }
  merged.learnedIds = [...new Set(merged.learnedIds)];
  merged.aiErrors = [...new Set(merged.aiErrors)];
  const seen = new Set();
  merged.todo = merged.todo.filter((item) => {
    const key = `${item.label}|${item.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return merged;
}

/**
 * Combines the DOM pass with the screen pass. A field the screen pass filled no longer counts as failed or needing review.
 */
export function mergeScreenPass(domReport, screenReport) {
  const merged = mergeAutofillReports([domReport, screenReport]);
  const filled = new Set(screenReport.success.map((entry) => entry.label));
  if (!filled.size) return merged;
  const keep = (entry) => !filled.has(entry.label);
  merged.failed = merged.failed.filter(keep);
  merged.needsReview = merged.needsReview.filter(keep);
  merged.review = merged.review.filter((label) => !filled.has(label));
  for (const label of filled) setTodoStatus(merged, label, 'success');
  return merged;
}
