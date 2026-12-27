import { classifyField, profileValue, REPEATABLE_KEYS, repeatableEntryCount } from '../core/field-rules.js';
import { classifyAddSectionButton } from '../core/repeatable-sections.js';
import { runAgenticLoop, runVerifierAgent } from './agent-runner.js';
import { draftWhyUs } from '../core/draft.js';
import { latestQuestion } from '../core/chat.js';
import { findLearnedValue } from '../core/learned.js';
import { isPlaceholderOption, matchOption } from '../core/options.js';
import { formatIsoDate, parseAnyDate } from '../core/form-date.js';
import { jmdLog } from './debug-log.js';
import { clearFieldHighlights, highlightLabel, rememberControl, setWizardPage } from './field-highlight.js';
import { fillBeat } from './fill-pacer.js';
import { chatScope, describeField, fieldLabel, groupQuestion, hasValue, isChatField, isCombobox, isRequired, isUsable } from './field-dom.js';
import { fieldFingerprint, isLearnable, isSafeNextButtonText, markFilled, saveAnswersOnNext } from './learn.js';
import { isDateInput, isDropdownTrigger, isVisibleControl, scanApplicationControls } from './form-scanner.js';
import { fillDateField } from './date-fill.js';
import {
  clickNode,
  dispatchBlur,
  fillCustomDropdown,
  fillNativeMultiSelect,
  fillNativeSelect,
  inspectCustomDropdownOptions,
  sleep,
  setTextValue,
  verifyTextValue,
  waitForRender,
} from './autofill-interaction.js';
import {
  addFailed,
  addNeedsReview,
  addSkipped,
  addSuccess,
  AUTOFILL_PROGRESS_SOURCE,
  createAutofillReport,
  initializeTodo,
  onTodoChange,
  settleTodo,
  setTodoStatus,
} from '../core/autofill-report.js';
import {
  buildAutofillBatchPrompt,
  createAutofillCacheContext,
  createAutofillFieldSnapshot,
  groupAwareBatches,
  parseAutofillBatchAnswerWithConfidence,
  selectRelevantAutofillOptions,
} from '../core/autofill-ai.js';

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

function controlName(el, label = '') {
  const id = el?.id ? `#${el.id}` : '';
  const name = el?.name ? ` name=${el.name}` : '';
  return `"${label || el?.name || el?.id || el?.tagName}" [${el?.tagName?.toLowerCase()}${id}${name}]`;
}

/** Applies a value using the control type and verifies the result. Logs the outcome for each control. */
export async function applyValue(el, wanted) {
  jmdLog('APPLY_VALUE', `${controlName(el)} wanted="${String(wanted || '').slice(0, 60)}"`);
  const result = await applyValueToControl(el, wanted);
  jmdLog('APPLY_RESULT', `${controlName(el)} ok=${result.ok}${result.reason ? ` reason="${result.reason}"` : ''}`);
  return result;
}

async function applyValueToControl(el, wanted) {
  if (!wanted) return { ok: false, reason: 'The profile has no value for this field' };
  if (isDateInput(el)) {
    const date = parseAnyDate(wanted, el.getAttribute?.('placeholder') || '');
    if (date) return fillDateField(el, formatIsoDate(date));
    jmdLog('DATE_UNREADABLE', `${controlName(el)} could not read "${String(wanted).slice(0, 60)}" as a date`);
    return { ok: false, reason: 'The saved date could not be read as a date. Use a form like 1 Aug 2024 or 2024-08-01' };
  }
  if (el.tagName === 'SELECT') {
    if (el.multiple) {
      const values = String(wanted).split(/[,;|]+/).map((value) => value.trim()).filter(Boolean);
      return fillNativeMultiSelect(el, values);
    }
    return fillNativeSelect(el, wanted);
  }
  const isCustomDropdown = isDropdownTrigger(el);
  if (el.tagName === 'BUTTON' && !isCustomDropdown) {
    return { ok: false, reason: 'Button is not a dropdown control' };
  }
  if (isCustomDropdown) {
    const isMultiCustom =
      el.getAttribute?.('aria-multiselectable') === 'true' ||
      (typeof el.className === 'string' && el.className.includes('multiple'));
    if (isMultiCustom) {
      const values = String(wanted).split(/[,;|]+/).map((value) => value.trim()).filter(Boolean);
      let matched = 0;
      let lastReason = '';
      for (const value of values) {
        const result = await fillCustomDropdown(el, value);
        if (result.ok) matched += 1;
        else lastReason = result.reason;
      }
      return matched ? { ok: true, value: wanted } : { ok: false, reason: lastReason || 'None of the values are in this list' };
    }
    return fillCustomDropdown(el, wanted);
  }
  if (el.tagName === 'INPUT' && String(el.type || '').toLowerCase() === 'datetime-local') {
    const date = parseAnyDate(wanted, el.getAttribute?.('placeholder') || '');
    if (!date) return { ok: false, reason: 'The saved date could not be read as a date. Use a form like 1 Aug 2024 or 2024-08-01' };
    wanted = `${formatIsoDate(date)}T00:00`;
  }
  setTextValue(el, wanted);
  markFilled(el, wanted);
  dispatchBlur(el);
  await waitForRender(el);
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
    rememberControl(question, box);
    setTodoStatus(report, question, 'filling');
    jmdLog('CHAT_BOX', `question="${String(question).slice(0, 80)}"`);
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
async function reviewChoiceGroups(doc, profile, job, report, learned = [], aiJobs = [], queuedChoiceGroups = new WeakSet()) {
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
    rememberControl(question || first.name || 'Choice', first);
    setTodoStatus(report, question || first.name || 'Choice', 'filling');
    jmdLog('CHOICE_GROUP', `"${question || first.name || 'Choice'}" type=${first.type} options=${members.length}`);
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
        await waitForRender(member);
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
      if (queuedChoiceGroups.has(first)) continue;
      queuedChoiceGroups.add(first);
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

export { isSafeNextButtonText } from './learn.js';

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
  const items = scanApplicationControls(doc).map((entry) => {
    const label = entry.field.label || entry.field.name || entry.field.tag;
    const decision = classifyField(entry.field);
    if (hasValue(entry.el)) {
      return { label, type: todoType(entry.el), status: 'success' };
    }
    if (decision?.kind === 'skip') {
      return { label, type: todoType(entry.el), status: 'skipped', reason: decision.reason };
    }
    return { label, type: todoType(entry.el), status: 'pending' };
  });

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
    const alreadyAnswered = members.some((member) => member.checked);
    items.push({
      label: question || first.name || 'Choice',
      type: first.type,
      status: alreadyAnswered ? 'success' : decision?.kind === 'skip' ? 'skipped' : 'pending',
      reason: !alreadyAnswered && decision?.kind === 'skip' ? decision.reason : '',
    });
  }

  for (const box of doc.querySelectorAll(CHAT_TEXT_BOX)) {
    const scope = chatScope(box);
    if (!scope) continue;
    const question = latestQuestion(scope.innerText);
    if (question) {
      items.push({
        label: question,
        type: 'chat',
        status: String(chatText(box) || '').trim() ? 'success' : 'pending',
      });
    }
  }

  initializeTodo(report, items);
  return report.todo;
}

async function requestAiAnswers(profile, job, jobs, report, learned = []) {
  const usable = (Array.isArray(jobs) ? jobs : []).slice(0, 20);
  if (!usable.length) return;

  const cacheContext = createAutofillCacheContext(profile, job);
  const fields = usable.map((jobItem) => {
    const sourceOptions = jobItem.field.options;
    const options = selectRelevantAutofillOptions(sourceOptions, {
      profile,
      job,
      field: jobItem.field,
      learned,
    });
    return createAutofillFieldSnapshot({
      ...jobItem.field,
      id: jobItem.id,
      label: jobItem.field.label || jobItem.field.name || jobItem.field.tag || 'Field',
      options,
      optionCount: Array.isArray(sourceOptions) ? sourceOptions.length : 0,
      cacheContext,
    });
  });
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  const unresolved = [];
  const answers = {};
  const cachedIds = new Set();
  const rejectedCachedFields = [];

  if (globalThis.chrome?.runtime?.sendMessage) {
    try {
      const cached = await chrome.runtime.sendMessage({ type: 'GET_AUTOFILL_AI_CACHE', fields });
      for (const [id, answer] of Object.entries(cached?.answers || {})) {
        if (fieldsById.has(id) && answer) {
          answers[id] = String(answer).trim();
          cachedIds.add(id);
        }
      }
    } catch (error) {
      console.warn('JobMeDaddy: could not read verified autofill cache.', error);
    }
  }

  for (const field of fields) {
    if (!answers[field.id]) unresolved.push(field);
  }
  jmdLog('AI_CACHE', `${cachedIds.size} reused, ${unresolved.length} need an answer`);

  const lowConfidenceIds = new Set();
  let aiError = '';
  if (unresolved.length && globalThis.LanguageModel) {
    try {
      const availability = await globalThis.LanguageModel.availability?.({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
      if (availability === 'available' || availability === 'downloadable') {
        for (const batch of groupAwareBatches(unresolved, 20)) {
          // Batches are independent, so each gets a fresh session instead of growing one shared context.
          const nano = await globalThis.LanguageModel.create({
            temperature: 0.1,
            topK: 3,
          });
          try {
            const raw = await nano.prompt(buildAutofillBatchPrompt({ profile, job, fields: batch, learned }));
            const nanoAnswers = parseAutofillBatchAnswerWithConfidence(raw, { learned });
            let batchCount = 0;
            for (const [id, entry] of Object.entries(nanoAnswers)) {
              if (!batch.some((field) => field.id === id) || !entry?.answer) continue;
              if (entry.confidence === 'low') {
                lowConfidenceIds.add(id);
                continue;
              }
              answers[id] = entry.answer;
              batchCount += 1;
            }
            if (batchCount) {
              report.aiUsed = true;
              report.aiCount = (report.aiCount || 0) + batchCount;
            }
          } finally {
            nano.destroy?.();
          }
        }
      }
    } catch (error) {
      console.warn('JobMeDaddy: local AI was unavailable for autofill.', error);
      aiError = 'Local AI was unavailable.';
    }
  }

  const stillUnresolved = unresolved.filter((field) => !answers[field.id] && !lowConfidenceIds.has(field.id));
  if (stillUnresolved.length && globalThis.chrome?.runtime?.sendMessage) {
    jmdLog('AI_SERVICE', `asking the AI service for ${stillUnresolved.length} field(s)`);
    try {
      for (const batch of groupAwareBatches(stillUnresolved, 20)) {
        const response = await chrome.runtime.sendMessage({
          type: 'AI_AUTOFILL_FIELDS',
          profile,
          job,
          fields: batch,
          learned,
        });
        aiError = !response
          ? 'The extension received no response from its AI service. Reload JobMeDaddy and retry.'
          : response.error
            ? String(response.error).slice(0, 240)
            : '';
        if (response?.usedAi) {
          report.aiUsed = true;
          report.aiCount = (report.aiCount || 0) + Object.keys(response.answers || {}).length;
        }
        for (const [id, value] of Object.entries(response?.answers || {})) {
          if (!batch.some((field) => field.id === id) || !value) continue;
          const entry = typeof value === 'object' && value !== null ? value : { answer: value, confidence: 'medium' };
          const answer = String(entry.answer || '').trim();
          // "[existing value]" is a placeholder we add to prompts, so the AI must never return it as a value.
          if (!answer || answer === '[existing value]') continue;
          if (entry.confidence === 'low') {
            lowConfidenceIds.add(id);
            continue;
          }
          answers[id] = answer;
        }
      }
    } catch (error) {
      console.warn('JobMeDaddy: could not contact the AI autofill service.', error);
      aiError = 'The extension could not contact its AI service. Reload JobMeDaddy and retry.';
    }
  }

  if (aiError && !report.aiErrors.includes(aiError)) report.aiErrors.push(aiError);

  const verifiedAnswers = [];
  for (const jobItem of usable) {
    const answer = answers[jobItem.id];
    jmdLog('AI_ANSWER', `"${jobItem.label}" ${answer ? `answer="${String(answer).slice(0, 60)}"` : 'no trusted answer'}${lowConfidenceIds.has(jobItem.id) ? ' (low confidence)' : ''}`);
    if (!answer) {
      const reason = lowConfidenceIds.has(jobItem.id)
        ? 'AI answer had low confidence and needs your review'
        : aiError || 'No trusted answer was available';
      addNeedsReview(report, jobItem.label, reason);
      continue;
    }
    // One field at a time: light only this field, give it the same beat as other fields, then write it.
    setTodoStatus(report, jobItem.label, 'filling');
    await fillBeat();
    try {
      if (jobItem.kind === 'choice') {
        const choices = jobItem.choiceEntries;
        const index = matchOption(choices.map((choice) => ({ text: choice.text })), answer);
        if (index >= 0) {
          const member = choices[index].member;
          clickNode(member);
          member.dispatchEvent(new Event('change', { bubbles: true }));
          await waitForRender(member);
          if (member.checked) {
            addSuccess(report, jobItem.label);
            verifiedAnswers.push({ field: fieldsById.get(jobItem.id), answer });
          } else {
            if (cachedIds.has(jobItem.id)) rejectedCachedFields.push(fieldsById.get(jobItem.id));
            addFailed(report, jobItem.label, 'The choice did not become checked');
          }
        } else {
          if (cachedIds.has(jobItem.id)) rejectedCachedFields.push(fieldsById.get(jobItem.id));
          addNeedsReview(report, jobItem.label, 'AI answer did not match an available choice');
        }
        continue;
      }
      const result = await applyValue(jobItem.el, answer);
      if (result.ok) {
        addSuccess(report, jobItem.label);
        verifiedAnswers.push({ field: fieldsById.get(jobItem.id), answer });
      } else {
        if (cachedIds.has(jobItem.id)) rejectedCachedFields.push(fieldsById.get(jobItem.id));
        addFailed(report, jobItem.label, result.reason);
      }
    } catch (error) {
      if (cachedIds.has(jobItem.id)) rejectedCachedFields.push(fieldsById.get(jobItem.id));
      addFailed(report, jobItem.label, `Could not apply the answer: ${String(error?.message || error).slice(0, 180)}`);
    }
  }

  if (rejectedCachedFields.length && globalThis.chrome?.runtime?.sendMessage) {
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'DELETE_REJECTED_AUTOFILL_AI_CACHE',
        fields: rejectedCachedFields,
      });
      if (result?.error) throw new Error(result.error);
    } catch (error) {
      console.warn('JobMeDaddy: could not remove a rejected autofill cache entry.', error);
    }
  }

  if (verifiedAnswers.length && globalThis.chrome?.runtime?.sendMessage) {
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'CACHE_VERIFIED_AUTOFILL_ANSWERS',
        entries: verifiedAnswers,
      });
      if (result?.error) throw new Error(result.error);
    } catch (error) {
      console.warn('JobMeDaddy: could not cache verified autofill answers.', error);
    }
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
/** Upper bound on Add clicks per run. Each section still stops at its resume count minus the one existing entry. */
const MAX_REPEAT_ADD_CLICKS = 15;

async function expandRepeatableSections(doc, profile = {}) {
  const expCount = Array.isArray(profile?.experience) ? profile.experience.length : 0;
  const eduCount = Array.isArray(profile?.education) ? profile.education.length : 0;
  if (expCount <= 1 && eduCount <= 1) return 0;

  let clicks = 0;
  const maxClicks = MAX_REPEAT_ADD_CLICKS;
  const clickedTargets = { experience: 0, education: 0 };

  for (let round = 0; round < maxClicks; round++) {
    const candidates = [...doc.querySelectorAll('button, a[role="button"], [role="button"]')];
    let clickedThisRound = false;
    for (const el of candidates) {
      if (!isVisibleControl(el) || el.disabled || el.getAttribute?.('aria-disabled') === 'true') continue;
      if (el.closest?.('jobmedaddy-panel')) continue;
      const text = el.innerText || el.textContent || el.getAttribute?.('aria-label') || '';
      const kind = classifyAddSectionButton(text);
      if (!kind || kind === 'generic') continue;
      const needed = kind === 'experience' ? expCount - 1 : eduCount - 1;
      if (clickedTargets[kind] >= needed) continue;

      const beforeCount = scanApplicationControls(doc).length;
      clickNode(el);
      clickedTargets[kind] += 1;
      jmdLog('REPEAT_SECTION', `clicked ${kind} add button ${clickedTargets[kind]}/${needed}`);
      clicks += 1;
      clickedThisRound = true;
      await sleep(250);
      const afterCount = scanApplicationControls(doc).length;
      if (afterCount <= beforeCount) {
        // Stop clicking this section if the DOM didn't add any new controls.
        clickedTargets[kind] = needed;
      }
      break;
    }
    if (!clickedThisRound) break;
  }
  return clicks;
}

/** Profile keys that the AI must never guess. When the profile is empty, the field goes to review with this hint. */
const OPTIONS_FIELD_HINTS = {
  dateOfBirth: 'Add your date of birth in Options to fill this',
  state: 'Add your state or region in Options to fill this',
  website: 'Add your website in Options to fill this',
  linkedin: 'Add your LinkedIn URL in Options to fill this',
  github: 'Add your GitHub URL in Options to fill this',
};

/** Sends the checklist to the top page so the panel can update each row as its field is filled. Only labels and statuses are sent, never values. */
function publishTodoProgress(todo) {
  const items = (todo || []).map(({ label, type, status, reason, page }) => ({ label, type, status, reason, page: page || 1 }));
  try {
    (window.top || window).postMessage({ source: AUTOFILL_PROGRESS_SOURCE, todo: items }, '*');
  } catch {}
}

export async function autofillDocument(doc, { profile, resumeFile, job, learned = [] }) {
  profile = profile && typeof profile === 'object' ? profile : {};
  await expandRepeatableSections(doc, profile);
  const report = createAutofillReport();
  initializeTodo(report, scanAutofillTodo(doc));
  jmdLog('AUTOFILL_START', `${doc.location?.href || 'frame'} checklist=${report.todo.length} items`);
  clearFieldHighlights();
  setWizardPage(1);
  onTodoChange((todo, changed) => {
    if (changed) {
      jmdLog('ELEMENT_STATUS', `"${changed.label}" -> ${changed.status}${changed.reason ? ` (${changed.reason})` : ''}`);
      highlightLabel(changed.label, changed.status);
    }
    publishTodoProgress(todo);
  });
  publishTodoProgress(report.todo);
  const repeatIndices = new Map();
  const processed = new WeakSet();
  const isDecided = (el) => processed.has(el);
  const queuedChoiceGroups = new WeakSet();
  const aiJobs = [];
  let aiFlushPromise = Promise.resolve();
  let resumeAttached = false;

  async function processControl(entry) {
    const el = entry.el;
    if (processed.has(el) || !isVisibleControl(el) || isChatField(el)) return;
    processed.add(el);
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const field = entry.field;
    const label = field.label || field.name || field.tag;
    jmdLog('PROCESS_CONTROL', `${controlName(el, label)} type=${todoType(el)}`);
    rememberControl(label, el);
    setTodoStatus(report, label, 'filling');
    const decision = classifyField(field);
    jmdLog('RULE_MATCH', `${controlName(el, label)} -> ${decision ? JSON.stringify(decision) : 'no profile rule'}`);

    async function addOptionContext(aiField) {
      if (el.tagName === 'SELECT') {
        aiField.options = [...el.options]
          .filter((option) => !isPlaceholderOption(option))
          .map((option) => option.text);
      } else if (isDropdownTrigger(el)) {
        aiField.options = await inspectCustomDropdownOptions(el);
      }
      return aiField;
    }

    if (hasValue(el)) {
      addSuccess(report, label, 'ALREADY_FILLED');
      return;
    }

    if (decision && decision.kind !== 'skip') await fillBeat();

    if (isLearnable(el)) {
      const hit = findLearnedValue(learned, fieldFingerprint(el));
      if (hit) {
        jmdLog('LEARNED_MATCH', `${controlName(el, label)} id=${hit.id} value="${String(hit.value).slice(0, 60)}"`);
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

    if (decision?.kind === 'skip') {
      addSkipped(report, label, decision.reason);
      return;
    }

    if (!decision) {
      jmdLog('AI_QUEUED', `${controlName(el, label)} no profile rule, waiting for AI batch`);
      setTodoStatus(report, label, 'pending');
      const aiField = await addOptionContext({ ...field });
      await answerFieldNow({ id: `field-${label}`, kind: 'text', label, el, field: aiField });
      return;
    }

    if (decision.kind === 'resume') {
      jmdLog('RESUME_FIELD', `${controlName(el, label)} resumeFile=${Boolean(resumeFile)} alreadyAttached=${resumeAttached}`);
      if (resumeFile && !resumeAttached) {
        attachFile(el, resumeFile);
        resumeAttached = true;
        addSuccess(report, label);
      } else if (resumeAttached) {
        addSkipped(report, label, 'Resume already attached to another field');
      } else if (!resumeFile && field.required) {
        addNeedsReview(report, label, 'Resume not uploaded');
      } else {
        addSkipped(report, label, 'No resume saved in JobMeDaddy');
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
    if (repeated && repeatIndex >= repeatableEntryCount(profile, key)) {
      // The profile has no entry for this block. Asking the AI here produced invented companies and descriptions.
      jmdLog('PROFILE_KEY', `${controlName(el, label)} key=${key} entry=${repeatIndex} has no saved entry`);
      addNeedsReview(report, label, 'No saved entry for this repeated section. Add it in Options or fill it yourself');
      return;
    }
    const value = profileValue(profile, key, repeatIndex);
    jmdLog('PROFILE_KEY', `${controlName(el, label)} key=${key}${repeated ? ` entry=${repeatIndex}` : ''} value="${String(value).slice(0, 60)}"`);
    if (!value && OPTIONS_FIELD_HINTS[key]) {
      addNeedsReview(report, label, OPTIONS_FIELD_HINTS[key]);
      return;
    }
    if (!value) {
      jmdLog('AI_QUEUED', `${controlName(el, label)} profile has no ${key}, waiting for AI batch`);
      setTodoStatus(report, label, 'pending');
      const aiField = await addOptionContext({ ...field });
      await answerFieldNow({ id: `field-${label}`, kind: 'text', label, el, field: aiField });
      return;
    }
    const result = await applyValue(el, value);
    if (result.ok) {
      addSuccess(report, label);
    } else {
      addFailed(report, label, result.reason);
    }
  }

  /** Answers one AI-bound field before the loop moves on, so every field resolves in order. */
  async function answerFieldNow(aiJob) {
    jmdLog('AI_FIELD', `"${aiJob.label}" answered before the next field`);
    try {
      await requestAiAnswers(profile, job, [aiJob], report, learned);
    } catch (error) {
      console.warn('JobMeDaddy: AI autofill could not process a field.', error);
      const reason = 'AI could not process this field. Retry or complete it manually.';
      if (!report.aiErrors.includes(reason)) report.aiErrors.push(reason);
      addNeedsReview(report, aiJob.label, reason);
    }
  }

  function flushAiJobs() {
    const processQueue = async () => {
      while (aiJobs.length) {
        const batch = aiJobs.splice(0, 20);
        jmdLog('AI_BATCH', `${batch.length} field(s): ${batch.map((jobItem) => `"${jobItem.label}"`).join(', ').slice(0, 300)}`);
        try {
          await requestAiAnswers(profile, job, batch, report, learned);
        } catch (error) {
          console.warn('JobMeDaddy: AI autofill could not process a field batch.', error);
          const reason = 'AI could not process these fields. Retry or complete them manually.';
          if (!report.aiErrors.includes(reason)) report.aiErrors.push(reason);
          for (const jobItem of batch) addNeedsReview(report, jobItem.label, reason);
        }
      }
    };
    aiFlushPromise = aiFlushPromise.then(processQueue, processQueue);
    return aiFlushPromise;
  }

  for (const entry of scanApplicationControls(doc)) {
    await processControl(entry);
  }

  // Add repeated education or experience sections only when the profile has more records
  // and the portal exposes a clearly labelled add-section button.
  for (let index = 0; index < MAX_REPEAT_ADD_CLICKS; index++) {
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
    // Only labelled buttons count. A bare "Add another" sits under both sections, so clicking it could add the wrong one.
    const button = addButtons.find((node) => {
      const kind = classifyAddSectionButton(node.innerText || node.textContent || '');
      if (kind === 'experience') return missingExperience;
      if (kind === 'education') return missingEducation;
      return false;
    });
    if (!button) break;
    jmdLog('ADD_SECTION', `clicked "${String(button.innerText || button.textContent || '').trim().slice(0, 40)}"`);
    clickNode(button);
    await sleep(300);
    for (const entry of scanApplicationControls(doc)) {
      await processControl(entry);
    }
  }

  await answerChats(doc, { profile, job, report });
  await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs, queuedChoiceGroups);
  await flushAiJobs();
  await runAgenticLoop(doc, { profile, job, learned, report, isDecided });
  await runVerifierAgent(doc, { profile, job, learned, report, isDecided });

  // Application wizards reveal a new page after Next/Continue/Save-and-Continue.
  // This stops at Submit/Apply/Finish and never advances beyond six bounded pages.
  let currentPage = 1;
  let previousHref = doc.defaultView?.location?.href || doc.location?.href || '';
  let previousSignature = pageSignature(doc);
  for (let page = 0; page < 6; page++) {
    const nextButton = findSafeNextButton(doc);
    if (!nextButton) break;
    await saveAnswersOnNext(doc);
    clickNode(nextButton);
    jmdLog('NEXT_PAGE', `clicked "${String(nextButton.innerText || nextButton.textContent || nextButton.value || '').trim().slice(0, 40)}"`);
    await sleep(900);

    const entries = scanApplicationControls(doc);
    const afterHref = doc.defaultView?.location?.href || doc.location?.href || '';
    const afterSignature = pageSignature(doc);
    const newEntries = entries.filter((entry) => !processed.has(entry.el));
    if (!newEntries.length) break;
    currentPage += 1;
    setWizardPage(currentPage);
    initializeTodo(report, [
      ...report.todo,
      ...entries.map((entry) => ({
        label: entry.field.label || entry.field.name || entry.field.tag,
        type: todoType(entry.el),
        status: 'pending',
        page: currentPage,
      })),
    ]);
    for (const entry of newEntries) await processControl(entry);
    await answerChats(doc, { profile, job, report });
    await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs, queuedChoiceGroups);
    await flushAiJobs();

    previousHref = afterHref;
    previousSignature = afterSignature;
  }

  await answerChats(doc, { profile, job, report });
  await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs, queuedChoiceGroups);
  await flushAiJobs();
  await runAgenticLoop(doc, { profile, job, learned, report, isDecided });
  await runVerifierAgent(doc, { profile, job, learned, report, isDecided });

  let observer = null;
  let observerTimer = null;
  let stopped = false;
  const stopObserver = () => {
    stopped = true;
    if (observerTimer) clearTimeout(observerTimer);
    observer?.disconnect();
  };
  if (doc?.body) {
    let lateScanBusy = false;
    observer = new MutationObserver(() => {
      if (stopped || lateScanBusy) return;
      if (observerTimer) clearTimeout(observerTimer);
      observerTimer = setTimeout(async () => {
        // Our own fills also mutate the DOM. Only run when a control has never been processed.
        const fresh = scanApplicationControls(doc).filter((entry) => !processed.has(entry.el));
        if (!fresh.length || lateScanBusy) return;
        lateScanBusy = true;
        try {
          jmdLog('LATE_FIELDS_SCAN', `new controls after autofill: ${fresh.length}`);
          for (const entry of fresh) await processControl(entry);
          await answerChats(doc, { profile, job, report });
          await reviewChoiceGroups(doc, profile, job, report, learned, aiJobs, queuedChoiceGroups);
          await flushAiJobs();
        } finally {
          lateScanBusy = false;
        }
      }, 150);
    });
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
    setTimeout(stopObserver, 10000);
  }
  settleTodo(report);
  publishTodoProgress(report.todo);
  jmdLog('AUTOFILL_END', `${doc.location?.href || 'frame'} success=${report.success.length} failed=${report.failed.length} review=${report.needsReview.length} skipped=${report.skipped.length}`);
  return report;
}
