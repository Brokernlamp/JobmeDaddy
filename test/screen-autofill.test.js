import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCREEN_MAX_ACTIONS,
  SCREEN_MAX_TARGETS,
  buildReviewTargets,
  buildScreenAutofillPrompt,
  mapPointToViewport,
  parseScreenAutofillPlan,
} from '../src/core/screen-autofill.js';

test('review targets merge needs-review and failed fields, dedupe labels, and cap the count', () => {
  const report = {
    needsReview: [{ label: 'Seniority Level', reason: 'pick one' }],
    failed: [
      { label: 'seniority level', reason: 'duplicate' },
      { label: 'Work Authorization', reason: '' },
    ],
  };
  assert.deepEqual(buildReviewTargets(report), [
    { label: 'Seniority Level', reason: 'pick one' },
    { label: 'Work Authorization', reason: '' },
  ]);
  const many = { needsReview: Array.from({ length: SCREEN_MAX_TARGETS + 5 }, (_, i) => ({ label: `Field ${i}`, reason: '' })) };
  assert.equal(buildReviewTargets(many).length, SCREEN_MAX_TARGETS);
});

test('screen-autofill prompt lists review targets so the AI decides them from the screenshot', () => {
  const prompt = buildScreenAutofillPrompt({
    profile: { knowledge: {} },
    job: {},
    targets: [{ label: 'Seniority Level', reason: 'select2 needs a choice' }],
  });
  assert.match(prompt, /Fields the form scan could not answer/);
  assert.match(prompt, /"Seniority Level" \(scan note: select2 needs a choice\)/);
});

test('screen-autofill prompt includes learned resume knowledge from the RAG corpus', () => {
  const prompt = buildScreenAutofillPrompt({
    profile: { knowledge: { experience: [{ company: 'Initech', title: 'Analyst', status: 'explicit', bullets: ['Ran payroll reports'] }] } },
    job: {},
    step: 1,
  });
  assert.match(prompt, /Initech/);
});

test('plan parser reads JSON wrapped in a code fence and keeps only valid actions', () => {
  const plan = parseScreenAutofillPlan(`\`\`\`json
{"done": false, "summary": "Filled name", "actions": [
  {"action": "fill", "x": 120, "y": 340, "value": "Ada Lovelace", "label": "Full name"},
  {"action": "submit", "x": 500, "y": 900},
  {"action": "fill", "value": "no coordinates"},
  {"action": "scroll", "value": "down"}
]}
\`\`\``);
  assert.equal(plan.done, false);
  assert.equal(plan.summary, 'Filled name');
  assert.deepEqual(plan.actions.map((action) => action.action), ['fill', 'scroll']);
  assert.deepEqual(plan.actions[0], { action: 'fill', x: 120, y: 340, value: 'Ada Lovelace', label: 'Full name' });
});

test('plan parser clamps coordinates to the screenshot and caps the action count', () => {
  const plan = parseScreenAutofillPlan(JSON.stringify({
    actions: [{ action: 'click', x: -20, y: 1400, label: 'Add another' }],
  }));
  assert.deepEqual([plan.actions[0].x, plan.actions[0].y], [0, 1000]);

  const many = Array.from({ length: SCREEN_MAX_ACTIONS + 5 }, () => ({ action: 'scroll', value: 'down' }));
  assert.equal(parseScreenAutofillPlan(JSON.stringify({ actions: many })).actions.length, SCREEN_MAX_ACTIONS);
});

test('plan parser treats unreadable output as a finished step with no actions', () => {
  assert.deepEqual(parseScreenAutofillPlan('I cannot help with that.'), { done: true, summary: '', actions: [] });
  assert.deepEqual(parseScreenAutofillPlan('{"actions": [oops]}').actions, []);
});

test('normalized screenshot points map to CSS pixels of the viewport', () => {
  assert.deepEqual(mapPointToViewport({ x: 500, y: 250 }, { width: 1200, height: 800 }), { x: 600, y: 200 });
});

test('prompt tells the model to ignore the panel and treats page text as data', () => {
  const prompt = buildScreenAutofillPrompt({
    profile: { contact: { fullName: 'Ada Lovelace' } },
    job: { title: 'Engineer', company: 'Acme' },
    step: 2,
    history: ['Filled name'],
  });
  assert.match(prompt, /Ada Lovelace/);
  assert.match(prompt, /JobMeDaddy panel/);
  assert.match(prompt, /untrusted data/);
  assert.match(prompt, /1\. Filled name/);
});
