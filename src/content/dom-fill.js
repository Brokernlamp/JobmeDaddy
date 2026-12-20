import { classifyField, profileValue, REPEATABLE_KEYS } from '../core/field-rules.js';
import { draftWhyUs } from '../core/draft.js';
import { latestQuestion } from '../core/chat.js';
import { findLearnedValue } from '../core/learned.js';
import { isPlaceholderOption, matchOption } from '../core/options.js';
import { chatScope, describeField, fieldLabel, groupQuestion, hasValue, isChatField, isCombobox, isRequired, isUsable } from './field-dom.js';
import { fieldFingerprint, isLearnable, markFilled } from './learn.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  setNativeValue(el, value);
  markFilled(el, value);
  dispatchChange(el);
}

/** Picks the best real option of a native select. Returns false when no option is a safe match. */
function setSelect(el, wanted) {
  const usable = [...el.options].filter((option) => !isPlaceholderOption(option));
  const index = matchOption(usable, wanted);
  if (index < 0) return false;
  const option = usable[index];
  setNativeValue(el, option.value);
  markFilled(el, option.text);
  dispatchChange(el);
  return true;
}

/** Visible options of the menu a combobox controls, falling back to every option on the page. */
function openOptions(el) {
  const doc = el.ownerDocument;
  const menuId = el.getAttribute('aria-controls') || el.getAttribute('aria-owns');
  const scope = (menuId && doc.getElementById(menuId)) || doc;
  return [...scope.querySelectorAll('[role="option"]')].filter((node) => node.getClientRects().length > 0 && !isChatField(node));
}

function clickNode(node) {
  const view = node.ownerDocument.defaultView;
  for (const type of ['mousedown', 'mouseup', 'click']) {
    node.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view }));
  }
}

/** Types the wanted answer into a combobox and clicks the matching menu option. Returns false when no option fits. */
async function fillCombobox(el, wanted) {
  setValue(el, wanted);
  let menu = [];
  // Menus render after typing, so poll briefly (up to about 1.5 seconds).
  for (let attempt = 0; attempt < 15 && menu.length === 0; attempt++) {
    await sleep(100);
    menu = openOptions(el);
  }
  const index = matchOption(menu.map((node) => ({ text: node.textContent })), wanted);
  if (index < 0) {
    setValue(el, '');
    return false;
  }
  clickNode(menu[index]);
  return true;
}

/** Writes a value using the method each control type needs. Returns false when the value could not be applied. */
async function applyValue(el, wanted) {
  if (el.tagName === 'SELECT') return setSelect(el, wanted);
  if (isCombobox(el)) return fillCombobox(el, wanted);
  setValue(el, wanted);
  return true;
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
      continue;
    }
    // Chat boxes are free text, so the box is treated as a textarea for essay questions.
    const decision = classifyField({ label: question, tag: 'textarea' });
    if (decision?.kind === 'skip') {
      report.skipped.push({ label: question, reason: decision.reason });
      continue;
    }
    let answer = '';
    if (decision?.kind === 'essay') answer = draftWhyUs({ companyName: job?.company, jobTitle: job?.title, profile });
    else if (decision?.kind === 'profile') answer = profileValue(profile, decision.key);
    if (!answer) {
      report.chatReview.push(question);
      continue;
    }
    setChatText(box, answer);
    report.chatFilled.push(question);
  }
}

/**
 * Radio and checkbox groups are never answered from the profile. Sensitive groups are reported as skipped,
 * and required groups with no answer go to review. Unanswered optional groups are left alone.
 */
function reviewChoiceGroups(doc, report) {
  const groups = new Map();
  let anonymous = 0;
  for (const el of doc.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
    if (el.disabled || isChatField(el)) continue;
    const key = el.name ? `${el.type}:${el.name}` : `anon:${anonymous++}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  }

  for (const members of groups.values()) {
    if (members.some((el) => el.checked)) continue;
    const first = members[0];
    const question = (first.type === 'radio' ? groupQuestion(first, doc) || fieldLabel(first, doc) : fieldLabel(first, doc) || groupQuestion(first, doc));
    const sensitive = classifyField({ label: question, type: first.type, tag: 'input' });
    if (sensitive?.kind === 'skip') {
      report.skipped.push({ label: question, reason: sensitive.reason });
      continue;
    }
    if (members.some((el) => isRequired(el, question))) report.review.push(question || first.name || 'Choice');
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
  const report = { filled: [], drafted: [], learned: [], learnedIds: [], skipped: [], review: [], chatFilled: [], chatReview: [] };
  const usedKeys = new Set();
  let resumeAttached = false;

  for (const el of doc.querySelectorAll('input, textarea, select')) {
    if (!isUsable(el) || isChatField(el)) continue;
    const field = describeField(el, doc);
    const label = field.label || field.name || field.tag;
    const decision = classifyField(field);

    if (decision?.kind === 'skip') {
      report.skipped.push({ label, reason: decision.reason });
      continue;
    }
    if (hasValue(el)) continue;

    if (isLearnable(el)) {
      const hit = findLearnedValue(learned, fieldFingerprint(el));
      if (hit && (await applyValue(el, hit.value))) {
        report.filled.push(label);
        report.learned.push(label);
        report.learnedIds.push(hit.id);
        continue;
      }
    }

    if (!decision) {
      if (field.required) report.review.push(label);
      continue;
    }

    if (decision.kind === 'resume') {
      if (resumeFile && !resumeAttached) {
        attachFile(el, resumeFile);
        resumeAttached = true;
        report.filled.push('Resume');
      } else if (!resumeFile && field.required) {
        report.review.push(label);
      }
      continue;
    }

    if (decision.kind === 'essay') {
      setValue(el, draftWhyUs({ companyName: job?.company, jobTitle: job?.title, profile }));
      report.drafted.push(label);
      continue;
    }

    const key = decision.key;
    const value = profileValue(profile, key);
    if (!value) {
      if (field.required) report.review.push(label);
      continue;
    }
    const repeated = REPEATABLE_KEYS.has(key);
    if (repeated && usedKeys.has(key)) {
      report.review.push(label);
      continue;
    }
    if (await applyValue(el, value)) {
      report.filled.push(label);
      if (repeated) usedKeys.add(key);
    } else {
      report.review.push(label);
    }
  }

  await answerChats(doc, { profile, job, report });
  reviewChoiceGroups(doc, report);
  return report;
}
