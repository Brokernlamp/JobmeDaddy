// Pure logic for the selection-rate tracker. No DOM or chrome access, so it runs under Node tests.
// "Selected" means an application led to an interview or an offer.
// Rates count only applications with a result. Pending ones ("applied") are shown separately, so they don't lower the rate.
import { labelFor } from './matching.js';

export const STATUS_LABELS = {
  applied: 'Applied, no reply yet',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  no_response: 'No response',
};
export const MIN_SAMPLE = 3;
export const BAND_LABELS = ['Strong match', 'Good match', 'Partial match', 'Weak match'];
const SELECTED = new Set(['interview', 'offer']);

const hasResult = (app) => app.status !== 'applied';
const isSelected = (app) => SELECTED.has(app.status);
const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

/**
 * @param {object[]} apps Tracked applications.
 * @returns {{total: number, pending: number, decided: number, selected: number, rate: number|null, bands: object[]}}
 */
export function selectionRate(apps) {
  const decided = apps.filter(hasResult);
  const selected = decided.filter(isSelected).length;
  const bands = BAND_LABELS.map((label) => {
    const inBand = decided.filter((app) => app.label === label);
    const bandSelected = inBand.filter(isSelected).length;
    return { label, decided: inBand.length, selected: bandSelected, rate: percent(bandSelected, inBand.length) };
  });
  return {
    total: apps.length,
    pending: apps.length - decided.length,
    decided: decided.length,
    selected,
    rate: percent(selected, decided.length),
    bands,
  };
}

/**
 * How applications in the same match band as this score turned out. Returns a rate only after minSample decided applications.
 * @param {number|null} score
 * @param {object[]} apps
 */
export function bandHistory(score, apps, minSample = MIN_SAMPLE) {
  if (score == null) return { label: null, decided: 0, selected: 0, rate: null, enough: false, minSample };
  const label = labelFor(score);
  const inBand = apps.filter((app) => hasResult(app) && app.label === label);
  const selected = inBand.filter(isSelected).length;
  const enough = inBand.length >= minSample;
  return { label, decided: inBand.length, selected, rate: enough ? percent(selected, inBand.length) : null, enough, minSample };
}

/**
 * Adds an application. A URL that is already tracked is returned unchanged, so pressing "Mark as applied" twice is harmless.
 * @returns {{list: object[], entry: object, created: boolean}}
 */
export function markApplied(list, job, { id, now, score = null, label = null }) {
  const existing = list.find((app) => app.url === job.url);
  if (existing) return { list, entry: existing, created: false };
  const entry = {
    id,
    url: job.url,
    title: job.title || 'Untitled role',
    company: job.company || '',
    source: job.source || '',
    score,
    label,
    status: 'applied',
    appliedAt: now,
    updatedAt: now,
  };
  return { list: [entry, ...list], entry, created: true };
}

export function setStatus(list, id, status, now) {
  if (!STATUS_LABELS[status]) throw new Error(`Unknown application status: ${status}`);
  return list.map((app) => (app.id === id ? { ...app, status, updatedAt: now } : app));
}

export function removeApplication(list, id) {
  return list.filter((app) => app.id !== id);
}
