import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgentPlanPrompt,
  isSafeAgentClick,
  parseAgentPlan,
  resolveSelectValue,
  selectAgentActions,
  serializeAgentObservation,
} from '../src/core/agent-loop.js';

test('resolveSelectValue never maps "no" onto "None" or "Not applicable" and returns the canonical option', () => {
  assert.deepEqual(resolveSelectValue(['None', 'Not applicable', 'No'], 'no'), { ok: true, value: 'No' });
  assert.equal(resolveSelectValue(['None', 'Not applicable'], 'no').ok, false);
});

test('resolveSelectValue checks each part of a multi-select and rejects unlisted parts', () => {
  assert.deepEqual(resolveSelectValue(['Python', 'SQL', 'Java'], 'python, sql', { multiple: true }), {
    ok: true,
    value: 'Python, SQL',
  });
  assert.equal(resolveSelectValue(['Python', 'SQL'], 'python, cobol', { multiple: true }).ok, false);
});

test('isSafeAgentClick blocks Submit, Apply, and Delete buttons', () => {
  assert.equal(isSafeAgentClick('Submit Application'), false);
  assert.equal(isSafeAgentClick('Apply Now'), false);
  assert.equal(isSafeAgentClick('Delete Experience'), false);
  assert.equal(isSafeAgentClick('Add Experience'), true);
  assert.equal(isSafeAgentClick('Show more'), true);
});

test('serializeAgentObservation redacts values and indexes elements', () => {
  const obs = serializeAgentObservation({
    pageTitle: 'Preliminary questions',
    url: 'https://jobs.smartrecruiters.com/example',
    step: 1,
    elements: [
      { id: 'el-1', tag: 'input', type: 'text', label: 'Your Name', value: 'SECRET_VALUE', filled: true, required: true },
    ],
  });
  assert.equal(obs.elements.length, 1);
  assert.equal(obs.elements[0].filled, true);
  assert.equal('value' in obs.elements[0], false);
});

test('parseAgentPlan parses valid actions with confidence and ignores invalid ones', () => {
  const actions = parseAgentPlan(JSON.stringify({
    actions: [
      { action: 'fill', targetId: 'el-2', value: 'Built microservices', confidence: 'high' },
      { action: 'scroll', targetId: '', value: '', confidence: 'medium' },
      { action: 'invalid_op', targetId: 'el-3', value: 'x', confidence: 'high' },
      { action: 'done' },
    ],
  }));
  assert.deepEqual(actions, [
    { action: 'fill', targetId: 'el-2', value: 'Built microservices', confidence: 'high' },
    { action: 'scroll', targetId: '', value: '', confidence: 'medium' },
    { action: 'done', targetId: '', value: '', confidence: 'medium' },
  ]);
});

test('buildAgentPlanPrompt includes safety rules and indexed elements', () => {
  const obs = serializeAgentObservation({
    elements: [{ id: 'el-1', tag: 'textarea', label: 'Current job responsibilities', filled: false }],
  });
  const prompt = buildAgentPlanPrompt({ observation: obs, profile: { skills: ['JavaScript', 'Node.js'] }, job: { title: 'Software Engineer', company: 'Hitachi' } });
  assert.match(prompt, /\[el-1\]/);
  assert.match(prompt, /Never click Submit, Apply/);
  assert.match(prompt, /JavaScript, Node\.js/);
});

test('selectAgentActions keeps one valid field action per target and caps the batch', () => {
  const queue = selectAgentActions([
    { action: 'fill', targetId: 'el-1', value: 'Pune', confidence: 'high' },
    { action: 'fill', targetId: 'el-1', value: 'Duplicate', confidence: 'high' },
    { action: 'fill', targetId: 'el-2', value: 'x', confidence: 'low' },
    { action: 'fill', targetId: 'el-9', value: 'Unknown target', confidence: 'high' },
    { action: 'select', targetId: 'el-3', value: '', confidence: 'high' },
    { action: 'scroll', targetId: 'el-4', value: '', confidence: 'high' },
    { action: 'select', targetId: 'el-5', value: 'Yes', confidence: 'medium' },
    { action: 'fill', targetId: 'el-6', value: 'Extra', confidence: 'high' },
  ], ['el-1', 'el-2', 'el-3', 'el-4', 'el-5', 'el-6']);
  assert.deepEqual(queue.map((a) => a.targetId), ['el-1', 'el-5', 'el-6']);
});

test('buildAgentPlanPrompt shows field kind, dropdown options, and the last error', () => {
  const obs = serializeAgentObservation({
    elements: [{
      id: 'el-1',
      kind: 'dropdown',
      tag: 'div',
      label: 'Notice period',
      options: ['Immediate', '30 days'],
      lastError: 'Could not verify the value',
    }],
  });
  const prompt = buildAgentPlanPrompt({ observation: obs });
  assert.match(prompt, /kind=dropdown/);
  assert.match(prompt, /options=\[Immediate \| 30 days\]/);
  assert.match(prompt, /lastError="Could not verify the value"/);
});
