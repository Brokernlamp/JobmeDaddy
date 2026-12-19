import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latestQuestion } from '../src/core/chat.js';

test('latestQuestion returns the newest question when the chat has several', () => {
  const text = 'Hi there!\nWhat is your notice period?\nI am ready to start.\nWhat is your current CTC?';
  assert.equal(latestQuestion(text), 'What is your current CTC?');
});

test('latestQuestion falls back to an instruction line when there is no question mark', () => {
  assert.equal(latestQuestion('Thanks for applying\nEnter your notice period'), 'Enter your notice period');
});

test('latestQuestion ignores short lines', () => {
  assert.equal(latestQuestion('Hi\nOk\nWhat is your email?\nYes'), 'What is your email?');
});

test('latestQuestion returns an empty string when nothing looks like a question', () => {
  assert.equal(latestQuestion('Thanks for your time. We will be in touch soon.'), '');
  assert.equal(latestQuestion(''), '');
  assert.equal(latestQuestion(undefined), '');
});
