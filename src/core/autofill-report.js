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
  }));
  return report.todo;
}

function updateTodo(report, label, status, reason = '') {
  if (!report.todo) return;
  const item = report.todo.find((entry) => entry.label === label);
  if (item) {
    item.status = status;
    item.reason = reason;
  }
}

export function setTodoStatus(report, label, status, reason = '') {
  updateTodo(report, label, status, reason);
}

export function addSuccess(report, label, status = 'SUCCESS') {
  report.success.push({ label: label || 'Unlabeled field', status });
  report.filled.push(label);
  setTodoStatus(report, label, 'success');
}

export function addFailed(report, label, reason = 'Could not verify the selected value') {
  report.failed.push({ label: label || 'Unlabeled field', status: 'FAILED', reason });
  setTodoStatus(report, label, 'failed', reason);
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
