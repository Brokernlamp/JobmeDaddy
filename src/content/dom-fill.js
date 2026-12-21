import { classifyField, profileValue, REPEATABLE_KEYS } from '../core/field-rules.js';
import { draftWhyUs } from '../core/draft.js';
import { latestQuestion } from '../core/chat.js';
import { findLearnedValue } from '../core/learned.js';
import { matchOption } from '../core/options.js';
import { chatScope, describeField, fieldLabel, groupQuestion, hasValue, isChatField, isCombobox, isRequired, isUsable } from './field-dom.js';
import { fieldFingerprint, isLearnable, markFilled } from './learn.js';
import { isVisibleControl, scanApplicationControls } from './form-scanner.js';
import {
  clickNode,
  dispatchBlur,
  fillCustomDropdown,
  fillNativeMultiSelect,
  fillNativeSelect,
  sleep,
  setTextValue,
  verifyTextValue,
} from './autofill-interaction.js';
import {
  addFailed,
  addNeedsReview,
  addSkipped,
  addSuccess,
  createAutofillReport,
  initializeTodo,
  setTodoStatus,
} from '../core/autofill-report.js';
import { getAutofillAiCache, saveAutofillAiCache } from '../shared/storage.js';
import { buildAutofillBatchPrompt, normalizeAutofillCacheKey, parseAutofillBatchAnswer } from '../core/autofill-ai.js';

function setNativeValue(el, value) {
  // Use the native setter so React-controlled inputs see the change.
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
}

function dispatchInput(el, data = '') {
  try {
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data }));
  } catch {
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function dispatchChange(el) {
  dispatchInput(el);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function setValue(el, value) {
  setTextValue(el, value);
  markFilled(el, value);
  dispatchBlur(el);
}

/** Applies a value using the control type and verifies the result. */
async function applyValue(el, wanted) {
  if (!wanted) return { ok: false, reason: 'The profile has no value for this field' };
  if (el.tagName === 'SELECT') {
    if (el.multiple) {
      const values = String(wanted).split(/[,;|]+/).map((value) => value.trim()).filter(Boolean);
      return fillNativeMultiSelect(el, values);
    }
    return fillNativeSelect(el, wanted);
  }
  if (
    el.tagName === 'BUTTON' ||
    el.getAttribute?.('role') === 'combobox' ||
    el.getAttribute?.('aria-haspopup') === 'listbox' ||
    el.getAttribute?.('aria-haspopup') === 'menu'
  ) {
    if (el.tagName !== 'BUTTON' && (el.getAttribute?.('aria-multiselectable') === 'true' || el.className?.includes('multiple'))) {
      const values = String(wanted).split(/[,;|]+/).map((value) => value.trim()).filter(Boolean);
      let allOk = true;
      let lastReason = '';
      for (const value of values) {
        const result = await fillCustomDropdown(el, value);
        allOk = allOk && result.ok;
        if (!result.ok) lastReason = result.reason;
      }
      return allOk ? { ok: true, value: wanted } : { ok: false, reason: lastReason };
    }
    return fillCustomDropdown(el, wanted);
  }
  if (el.tagName === 'INPUT' && ['date', 'datetime-local', 'month'].includes(String(el.type || '').toLowerCase())) {
    const type = String(el.type || '').toLowerCase();
    const isoPattern = type === 'month' ? /^\d{4}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;
    if (!isoPattern.test(String(wanted).trim())) {
      return { ok: false, reason: 'The saved date format does not match this date control' };
    }
  }
  setTextValue(el, wanted);
  markFilled(el, wanted);
  dispatchBlur(el);
  return verifyTextValue(el, wanted)
    ? { ok: true, value: wanted }
    : { ok: false, reason: 'The text field did not retain the intended value' };
}

function attachFile(el, file) {
  const bytes = Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0));
  const transfer = new DataTransfer();
  transfer.items.add(new File([bytes], file.name, { type: file.type || 'application/pdf' }));
  el.files = transfer.files;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

const CHAT_TEXT_BOX = 'textarea, input:not([type]), input[type="text"], [contenteditable]:not([contenteditable="false"])';

function chatText(el) {
  return el.isContentEditable ? el.textContent : el.value;
}

/**
 * Types into a chat box so React-controlled inputs and contenteditable editors register the text in state.
 * Never clicks Send/Submit or presses Enter; the user always sends/submits.
 */
function setChatText(el, value) {
  if (el.isContentEditable) {
    el.focus();
    const sel = el.ownerDocument.getSelection();
    if (sel) {
      const range = el.ownerDocument.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    const inserted = typeof el.ownerDocument.execCommand === 'function'
      ? el.ownerDocument.execCommand('insertText', false, value)
      : false;
    if (!inserted) el.textContent = value;
    dispatchInput(el, value);
    return;
  }
  el.focus();
  setNativeValue(el, value);
  dispatchInput(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Answers the question a chatbot is asking, such as Naukri's apply drawer. Only the chat's own text box is filled.
 * The chat is never sent, files are never attached, and option chips are never clicked. The user presses Send.
 */
async function answerChats(doc, { profile, job, report }) {
  const seen = new Set();
  for (const box of doc.querySelectorAll(CHAT_TEXT_BOX)) {
    const scope = chatScope(box);
    if (!scope || seen.has(scope) || !isUsable(box)) continue;
    seen.add(scope);
    // The user already typed here, so their answer wins.
    if (chatText(box).trim()) continue;

    const question = latestQuestion(scope.innerText);
    if (!question) {
      report.chatReview.push('Chat question not found, answer it yourself');
      addNeedsReview(report, 'Chat question', 'Chat question not found');
      continue;
    }
    setTodoStatus(report, question, 'filling');
    // Chat boxes are free text, so the box is treated as a textarea for essay questions.
    const decision = classifyField({ label: question, tag: 'textarea' });
    if (decision?.kind === 'skip') {
      addSkipped(report, question, decision.reason);
      continue;
    }
    let answer = '';
    if (decision?.kind === 'essay') answer = draftWhyUs({ companyName: job?.company, jobTitle: job?.title, profile });
    else if (decision?.kind === 'profile') answer = profileValue(profile, decision.key);
    if (!answer) {
      report.chatReview.push(question);
      addNeedsReview(report, question);
      continue;
    }
    setChatText(box, answer);
    if (String(chatText(box) || '').trim() === String(answer).trim()) {
      report.chatFilled.push(question);
      addSuccess(report, `Chat: ${question}`);
    } else {
      report.chatReview.push(question);
      addFailed(report, `Chat: ${question}`, 'The chat box did not retain the answer');
    }
  }
}

/**
 * Radio and checkbox groups are never answered from the profile. Sensitive groups are reported as skipped,
 * and required groups with no answer go to review. Unanswered optional groups are left alone.
 */
async function reviewChoiceGroups(doc, profile, job, report, learned = [], aiJobs = []) {
  const groups = new Map();
  let anonymous = 0;
  for (const el of doc.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
    if (el.disabled || isChatField(el) || !isVisibleControl(el)) continue;
    const key = el.name ? `${el.type}:${el.name}` : `anon:${anonymous++}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  }

  for (const members of groups.values()) {
    const first = members[0];
    const question = (first.type === 'radio' ? groupQuestion(first, doc) || fieldLabel(first, doc) : fieldLabel(first, doc) || groupQuestion(first, doc));
    setTodoStatus(report, question || first.name || 'Choice', 'filling');
    if (members.some((el) => el.checked)) {
      addSuccess(report, question || first.name || 'Choice', 'ALREADY_FILLED');
      continue;
    }
    const sensitive = classifyField({ label: question, type: first.type, tag: 'input' });
    if (sensitive?.kind === 'skip') {
      addSkipped(report, question, sensitive.reason);
      continue;
    }

    let saved = null;
    if (question) {
      const fingerprint = fieldFingerprint(first);
      saved = findLearnedValue(learned, fingerprint);
    }
    if (saved?.value) {
      const choices = members.map((member) => ({
        text:
          fieldLabel(member, doc) ||
          member.labels?.[0]?.innerText ||
          member.closest('label')?.innerText ||
          member.value,
      }));
      const index = matchOption(choices, saved.value);
      if (index >= 0) {
        const member = members[index];
        clickNode(member);
        member.dispatchEvent(new Event('change', { bubbles: true }));
        if (member.checked) {
          addSuccess(report, question || first.name || 'Choice');
          report.learned.push(question || first.name || 'Choice');
          report.learnedIds.push(saved.id);
          continue;
        }
        addFailed(report, question || first.name || 'Choice', 'The choice did not become checked');
        continue;
      }
    }

    const choiceEntries = members.map((member) => ({
      member,
      text:
        fieldLabel(member, doc) ||
        member.labels?.[0]?.innerText ||
        member.closest('label')?.innerText ||
        member.value ||
        '',
    })).filter((choice) => choice.text);
    if (choiceEntries.length) {
      if (aiJobs.some((jobItem) => jobItem.kind === 'choice' && jobItem.label === (question || first.name || 'Choice'))) continue;
      aiJobs.push({
        id: `choice-${aiJobs.length + 1}`,
        kind: 'choice',
        label: question || first.name || 'Choice',
        choiceEntries,
        field: {
          label: question || first.name || 'Choice',
          name: first.name || '',
          context: question || '',
          options: choiceEntries.map((choice) => choice.text),
          type: first.type,
          tag: 'input',
        },
      });
    } else if (members.some((el) => isRequired(el, question))) {
      addNeedsReview(report, question || first.name || 'Choice', 'No available choices were found');
    }
  }
}

function todoType(el) {
  if (el.tagName === 'SELECT') return el.multiple ? 'multi-select' : 'dropdown';
  if (el.type === 'file') return 'file';
  if (el.type === 'radio') return 'radio';
  if (el.type === 'checkbox') return 'checkbox';
  if (el.tagName === 'TEXTAREA') return 'textarea';
  if (el.tagName === 'BUTTON' || el.getAttribute?.('role') === 'combobox') return 'custom-dropdown';
  return 'text';
}

export function isSafeNextButtonText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!clean) return false;
  if (/^(submit|apply|send|send application|finish|complete application|confirm application)\b/.test(clean)) return false;
  return /\b(next|continue|proceed|save and continue|save & continue|next step|continue to)\b/.test(clean);
}

function findSafeNextButton(doc) {
  const candidates = [
    ...doc.querySelectorAll('button, a, [role="button"], input[type="submit"], input[type="button"]'),
  ];
  for (const el of candidates) {
    if (!isVisibleControl(el) || el.disabled || el.getAttribute?.('aria-disabled') === 'true') continue;
    if (el.closest?.('jobmedaddy-panel')) continue;
    const text =
      el.innerText ||
      el.textContent ||
      el.value ||
      el.getAttribute?.('aria-label') ||
      '';
    if (isSafeNextButtonText(text)) return el;
  }
  return null;
}

function pageSignature(doc) {
  const fields = scanApplicationControls(doc).map((entry) => (
    `${entry.field.label || ''}|${entry.field.name || ''}|${entry.field.tag || ''}`
  ));
  return `${doc.location?.href || doc.defaultView?.location?.href || ''}|${fields.join('|')}|${String(doc.body?.innerText || '').slice(0, 1200)}`;
}

/** Returns the fields and choices the Apply tab should show before autofill starts. */
export function scanAutofillTodo(doc) {
  const report = createAutofillReport();
  const items = scanApplicationControls(doc).map((entry) => ({
    label: entry.field.label || entry.field.name || entry.field.tag,
    type: todoType(entry.el),
  }));

  const choiceGroups = new Map();
  let anonymous = 0;
  for (const el of doc.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
    if (el.disabled || isChatField(el) || !isVisibleControl(el)) continue;
    const key = el.name ? `${el.type}:${el.name}` : `anon:${anonymous++}`;
    if (!choiceGroups.has(key)) choiceGroups.set(key, []);
    choiceGroups.get(key).push(el);
  }
  for (const members of choiceGroups.values()) {
    const first = members[0];
    const question =
      first.type === 'radio'
        ? groupQuestion(first, doc) || fieldLabel(first, doc)
        : fieldLabel(first, doc) || groupQuestion(first, doc);
    const decision = classifyField({ label: question, type: first.type, tag: 'input', name: first.name || '' });
    if (decision?.kind === 'skip') continue;
    items.push({ label: question || first.name || 'Choice', type: first.type });
  }

  for (const box of doc.querySelectorAll(CHAT_TEXT_BOX)) {
    const scope = chatScope(box);
    if (!scope) continue;
    const question = latestQuestion(scope.innerText);
    if (question) items.push({ label: question, type: 'chat' });
  }

  initializeTodo(report, items);
  return report.todo;
}

async function requestAiAnswers(profile, job, jobs, report, learned = []) {
  const usable = (Array.isArray(jobs) ? jobs : []).slice(0, 20);
  if (!usable.length) return;

  const fields = usable.map((jobItem) => ({
    id: jobItem.id,
    label: jobItem.field.label || jobItem.field.name || jobItem.field.tag || 'Field',
    name: jobItem.field.name || '',
    context: jobItem.field.context || '',
    type: jobItem.field.type || jobItem.field.tag || 'text',
    options: Array.isArray(jobItem.field.options) ? jobItem.field.options : [],
  }));

  const cache = await getAutofillAiCache().catch(() => ({}));
  const unresolved = [];
  const answers = {};
  const now = Date.now();
  for (const field of fields) {
    const key = normalizeAutofillCacheKey(field);
    const cached = key ? cache[key] : null;
    if (cached?.answer && Number(cached.updatedAt || 0) + 1000 * 60 * 60 * 24 * 90 > now) {
      answers[field.id] = cached.answer;
    } else {
      unresolved.push(field);
    }
  }

  if (unresolved.length && globalThis.LanguageModel) {
    try {
      const availability = await globalThis.LanguageModel.availability?.({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
      if (availability === 'available' || availability === 'downloadable') {
        const nano = await globalThis.LanguageModel.create({
          temperature: 0.1,
          topK: 3,
        });
        const raw = await nano.prompt(buildAutofillBatchPrompt({ profile, job, fields: unresolved, learned }));
        nano.destroy?.();
        const nanoAnswers = parseAutofillBatchAnswer(raw);
        for (const [id, answer] of Object.entries(nanoAnswers)) {
          const field = unresolved.find((item) => item.id === id);
          if (!field || !answer) continue;
          answers[id] = answer;
          const key = normalizeAutofillCacheKey(field);
          if (key) cache[key] = { answer, updatedAt: now };
        }
        await saveAutofillAiCache(cache).catch(() => {});
      }
    } catch {
      // The local model is optional. The BYOK batch remains available below.
    }
  }

  const stillUnresolved = unresolved.filter((field) => !answers[field.id]);
  if (stillUnresolved.length && globalThis.chrome?.runtime?.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'AI_AUTOFILL_FIELDS',
        profile,
        job,
        fields: stillUnresolved,
        learned,
      });
      if (response?.usedAi) {
        report.aiUsed = true;
        report.aiCount = (report.aiCount || 0) + Object.keys(response.answers || {}).length;
      }
      for (const [id, answer] of Object.entries(response?.answers || {})) {
        if (answer) answers[id] = String(answer).trim();
      }
    } catch {
      // Leave unresolved fields for manual review.
    }
  }

  for (const jobItem of usable) {
    const answer = answers[jobItem.id];
    if (!answer) {
      addNeedsReview(report, jobItem.label, 'No trusted answer was available');
      continue;
    }
    if (jobItem.kind === 'choice') {
      const choices = jobItem.choiceEntries;
      const index = matchOption(choices.map((choice) => ({ text: choice.text })), answer);
      if (index >= 0) {
        const member = choices[index].member;
        clickNode(member);
        member.dispatchEvent(new Event('change', { bubbles: true }));
        if (member.checked) {
          addSuccess(report, jobItem.label);
        } else {
          addFailed(report, jobItem.label, 'The choice did not become checked');
        }
      } else {
        addNeedsReview(report, jobItem.label, 'AI answer did not match an available choice');
      }
      continue;
    }
    const result = await applyValue(jobItem.el, answer);
    if (result.ok) addSuccess(report, jobItem.label);
    else addFailed(report, jobItem.label, result.reason);
  }
}

/**
 * Fills what can be filled safely. Never clicks buttons, so submitting is always left to the user.
 * Order per field: skip rules, existing value, confirmed learned answer, then resume, draft, or profile.
 * A profile key that already filled one field (for example a second Company) goes to review instead.
 * Chat controls are handled only by answerChats, never by the form rules.
 * @param {object[]} [learned] stored learned entries; only confirmed ones are used
 * @returns {Promise<{filled: string[], drafted: string[], learned: string[], learnedIds: string[], skipped: {label: string, reason: string}[], review: string[], chatFilled: string[], chatReview: string[]}>}
 */
export async function autofillDocument(doc, { profile, resumeFile, job, learned = [] }) {
  profile = profile && typeof profile === 'object' ? profile : {};
  const report = createAutofillReport();
  initializeTodo(report, scanAutofillTodo(doc));
  const repeatIndices = new Map();
  const processed = new WeakSet();
  const aiJobs = [];
  let resumeAttached = false;

  async function processControl(entry) {
    const el = entry.el;
    if (processed.has(el) || !isVisibleControl(el) || isChatField(el)) return;
    processed.add(el);
    const field = entry.field;
    const label = field.label || field.name || field.tag;
    setTodoStatus(report, label, 'filling');
    const decision = classifyField(field);

    if (decision?.kind === 'skip') {
      addSkipped(report, label, decision.reason);
      return;
    }
    if (hasValue(el)) {
      addSuccess(report, label, 'ALREADY_FILLED');
      return;
    }

    if (isLearnable(el)) {
      const hit = findLearnedValue(learned, fieldFingerprint(el));
      if (hit) {
        const result = await applyValue(el, hit.value);
        if (result.ok) {
          addSuccess(report, label);
        } else {
          addFailed(report, label, result.reason);
          return;
        }
        report.learned.push(label);
        report.learnedIds.push(hit.id);
        return;
      }
    }

    if (!decision) {
      const aiField = { ...field };
      if (el.tagName === 'SELECT') {
        aiField.options = [...el.options]
          .filter((option) => option.value !== '' && !/^(select|choose|--)/i.test(option.text))
          .map((option) => option.text)
          .slice(0, 80);
      }
      aiJobs.push({
        id: `field-${aiJobs.length + 1}`,
        kind: 'text',
        label,
        el,
        field: aiField,
      });
      return;
    }

    if (decision.kind === 'resume') {
      if (resumeFile && !resumeAttached) {
        attachFile(el, resumeFile);
        resumeAttached = true;
        addSuccess(report, 'Resume');
      } else if (!resumeFile && field.required) {
        addNeedsReview(report, label, 'Resume not uploaded');
      }
      return;
    }

    if (decision.kind === 'essay') {
      const answer = draftWhyUs({ companyName: job?.company, jobTitle: job?.title, profile });
      setTextValue(el, answer);
      markFilled(el, answer);
      dispatchBlur(el);
      if (!verifyTextValue(el, answer)) {
        addFailed(report, label, 'The drafted answer was not retained');
        return;
      }
      report.drafted.push(label);
      addSuccess(report, label);
      return;
    }

    const key = decision.key;
    const repeated = REPEATABLE_KEYS.has(key);
    const repeatIndex = repeated ? (repeatIndices.get(key) || 0) : 0;
    if (repeated) repeatIndices.set(key, repeatIndex + 1);
    const value = profileValue(profile, key, repeatIndex);
    if (!value) {
      const aiField = { ...field };
      if (el.tagName === 'SELECT') {
        aiField.options = [...el.options]
          .filter((option) => option.value !== '' && !/^(select|choose|--)/i.test(option.text))
          .map((option) => option.text)
          .slice(0, 80);
      }
      aiJobs.push({
        id: `field-${aiJobs.length + 1}`,
        kind: 'text',
        label,
        el,
        field: aiField,
      });
      return;
    }
    const result = await applyValue(el, value);
    if (result.ok) {
      addSuccess(report, label);
    } else {
      addFailed(report, label, result.reason);
    }
  }

  for (const entry of scanApplicationControls(doc)) {
    await processControl(entry);
  }

  // Add repeated education or experience sections only when the profile has more records
  // and the portal exposes a clearly labelled add-section button.
  for (let index = 0; index < 3; index++) {
    const experienceCount = Array.isArray(profile.experience) ? profile.experience.length : 0;
    const educationCount = Array.isArray(profile.education) ? profile.education.length : 0;
    const experienceUsed = repeatIndices.get('company') || repeatIndices.get('title') || 0;
    const educationUsed =
      repeatIndices.get('school') || repeatIndices.get('degree') || repeatIndices.get('field') || 0;
    const missingExperience = experienceUsed < experienceCount;
    const missingEducation = educationUsed < educationCount;
    if (!missingExperience && !missingEducation) break;

    const addButtons = [
      ...doc.querySelectorAll('button, a, [role="button"]'),
    ].filter((node) => {
      if (!isVisibleControl(node)) return false;
      const text = String(node.innerText || node.textContent || '').trim();
      return /^(add|add another|add (another )?(experience|employment|work|education|school))/i.test(text);
    });
    const button = addButtons.find((node) => {
      const text = String(node.innerText || node.textContent || '').trim();
      if (missingExperience && /\b(experience|employment|work)\b/i.test(text)) return true;
      if (missingEducation && /\b(education|school|university|degree)\b/i.test(text)) return true;
      return /\b(add another)\b/i.test(text);
    });
    if (!button) break;
    clickNode(button);
    await sleep(300);
    for (const entry of scanApplicationControls(doc)) {
      await processControl(entry);
    }
  }

  // Application wizards reveal a new page after Next/Continue/Save-and-Continue.
  // This stops at Submit/Apply/Finish and never advances beyond six bounded pages.
  let previousHref = doc.defaultView?.location?.href || doc.location?.href || '';
  let previousSignature = pageSignature(doc);
  for (let page = 0; page < 6; page++) {
    const nextButton = findSafeNextButton(doc);
    if (!nextButton) break;
    clickNode(nextButton);
    await sleep(900);

    const entries = scanApplicationControls(doc);
    const afterHref = doc.defaultView?.location?.href || doc.location?.href || '';
    const afterSignature = pageSignature(doc);
    const newEntries = entries.filter((entry) => !processed.has(entry.el));
    if (newEntries.length === 0 && afterHref === previousHref && afterSignature === previousSignature) break;
    if (newEntries.length === 0) break;

    initializeTodo(report, [
      ...report.todo,
      ...entries.map((entry) => ({
        label: entry.field.label || entry.field.name || entry.field.tag,
        type: todoType(entry.el),
        status: 'pending',
      })),
    ]);
    for (const entry of newEntries) await processControl(entry);
    await answerChats(doc, { profile, job, report });
    await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs);

    previousHref = afterHref;
    previousSignature = afterSignature;
  }

  await answerChats(doc, { profile, job, report });
  await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs);
  await requestAiAnswers(profile, job, aiJobs, report, learned);

  let observer = null;
  let observerTimer = null;
  let stopped = false;
  const stopObserver = () => {
    stopped = true;
    if (observerTimer) clearTimeout(observerTimer);
    observer?.disconnect();
  };
  if (doc?.body) {
    observer = new MutationObserver(() => {
      if (stopped) return;
      if (observerTimer) clearTimeout(observerTimer);
      observerTimer = setTimeout(async () => {
        for (const entry of scanApplicationControls(doc)) {
          await processControl(entry);
        }
        await answerChats(doc, { profile, job, report });
        await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs);
        await requestAiAnswers(profile, job, aiJobs, report, learned);
      }, 150);
    });
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
    setTimeout(stopObserver, 10000);
  }
  return report;
}
