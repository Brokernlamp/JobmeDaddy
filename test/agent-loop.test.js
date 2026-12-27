import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgentPlanPrompt,
  isSafeAgentClick,
  parseAgentPlan,
  serializeAgentObservation,
} from '../src/core/agent-loop.js';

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
