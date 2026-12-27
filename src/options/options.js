import { parseResumeText, emptyProfile } from '../core/resume-parser.js';
import { extractResumeText } from '../core/extract-text.js';
import {
  getProfile, saveProfile, getResumeFile, saveResumeFile, clearResume, fileToBase64,
  getAiProvider, getGeminiApiKey, getOpenRouterApiKey,
  saveAiProvider, saveGeminiApiKey, saveOpenRouterApiKey,
} from '../shared/storage.js';

const $ = (id) => document.getElementById(id);
const MIME = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const CONTACT_FIELDS = [
  ['fullName', 'Full name'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location'],
  ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['website', 'Website'],
  ['dateOfBirth', 'Date of birth', 'date'], ['state', 'State / Region'],
];

let pendingFile = null; // a newly chosen file, not saved yet
let pendingKnowledge; // LLM knowledge record for a newly parsed resume; undefined means no new parse
let currentProfile = null;
const READ_LABEL = 'Read resume';
const SAVE_LABEL = 'Save';

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = label;
}

function labeled(text, input) {
  const label = document.createElement('label');
  label.textContent = text;
  label.append(input);
  return label;
}

function makeInput(name, value = '', type = 'text') {
  const input = document.createElement('input');
  input.type = type;
  input.name = name;
  input.value = value ?? '';
  return input;
}

function makeArea(name, value = '', rows = 3) {
  const area = document.createElement('textarea');
  area.name = name;
  area.rows = rows;
  area.value = value;
  return area;
}

function removeButton(row) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'danger';
  button.textContent = 'Remove';
  button.addEventListener('click', () => row.remove());
  return button;
}

function experienceRow(entry = {}) {
  const row = document.createElement('div');
  row.className = 'row exp-row';
  const grid = document.createElement('div');
  grid.className = 'grid';
  grid.append(
    labeled('Job title', makeInput('title', entry.title)),
    labeled('Company', makeInput('company', entry.company)),
    labeled('Start date', makeInput('startDate', entry.startDate)),
    labeled('End date', makeInput('endDate', entry.endDate)),
  );
  const current = makeInput('current', '', 'checkbox');
  current.checked = Boolean(entry.current);
  row.append(
    grid,
    labeled('Current job?', current),
    labeled('Bullet points (one per line)', makeArea('bullets', (entry.bullets || []).join('\n'), 4)),
    removeButton(row),
  );
  return row;
}

function educationRow(entry = {}) {
  const row = document.createElement('div');
  row.className = 'row edu-row';
  const grid = document.createElement('div');
  grid.className = 'grid';
  grid.append(
    labeled('School', makeInput('school', entry.school)),
    labeled('Degree', makeInput('degree', entry.degree)),
    labeled('Field of study', makeInput('field', entry.field)),
    labeled('Graduation year', makeInput('graduationYear', entry.graduationYear)),
    labeled('GPA', makeInput('gpa', entry.gpa)),
  );
  row.append(grid, removeButton(row));
  return row;
}

function renderEditor(profile) {
  profile = profile || emptyProfile();
  profile.contact = profile.contact || emptyProfile().contact;
  profile.skills = Array.isArray(profile.skills) ? profile.skills : [];
  profile.experience = Array.isArray(profile.experience) ? profile.experience : [];
  profile.education = Array.isArray(profile.education) ? profile.education : [];
  currentProfile = profile;
  const contactBox = $('contact-fields');
  contactBox.replaceChildren(
    ...CONTACT_FIELDS.map(([key, text, type]) => labeled(text, makeInput(`contact.${key}`, profile.contact[key], type))),
  );
  $('editor').querySelector('[name="summary"]').value = profile.summary || '';
  $('editor').querySelector('[name="skills"]').value = (profile.skills || []).join(', ');
  $('editor').querySelector('[name="yearsOfExperience"]').value = profile.yearsOfExperience ?? '';
  $('experience').replaceChildren(...profile.experience.map(experienceRow));
  $('education').replaceChildren(...profile.education.map(educationRow));
  $('editor').hidden = false;
}

function readText(name) {
  return $('editor').querySelector(`[name="${name}"]`).value.trim();
}

function readForm() {
  const base = { ...emptyProfile(), ...currentProfile };
  const contact = { ...base.contact };
  for (const [key] of CONTACT_FIELDS) {
    contact[key] = $('contact-fields').querySelector(`[name="contact.${key}"]`).value.trim();
  }
  const [firstName = '', ...rest] = contact.fullName.split(/\s+/);
  contact.firstName = firstName;
  contact.lastName = rest.join(' ');

  const years = readText('yearsOfExperience');

  return {
    ...base,
    contact,
    summary: readText('summary'),
    skills: readText('skills').split(',').map((s) => s.trim()).filter(Boolean),
    yearsOfExperience: years === '' ? null : Number(years),
    experience: [...$('experience').querySelectorAll('.exp-row')].map((row) => ({
      title: row.querySelector('[name="title"]').value.trim(),
      company: row.querySelector('[name="company"]').value.trim(),
      startDate: row.querySelector('[name="startDate"]').value.trim(),
      endDate: row.querySelector('[name="endDate"]').value.trim(),
      current: row.querySelector('[name="current"]').checked,
      bullets: row.querySelector('[name="bullets"]').value.split('\n').map((b) => b.trim()).filter(Boolean),
    })),
    education: [...$('education').querySelectorAll('.edu-row')].map((row) => ({
      school: row.querySelector('[name="school"]').value.trim(),
      degree: row.querySelector('[name="degree"]').value.trim(),
      field: row.querySelector('[name="field"]').value.trim(),
      graduationYear: row.querySelector('[name="graduationYear"]').value.trim(),
      gpa: row.querySelector('[name="gpa"]').value.trim(),
    })),
  };
}

async function onParse() {
  showError('');
  const file = $('resume-file').files[0];
  if (!file) return showError('Choose a PDF or DOCX file first.');
  setBusy($('parse'), true, 'Reading...');
  $('upload-status').textContent = `Reading ${file.name}...`;
  try {
    const text = await extractResumeText(file);
    if (text.trim().length < 50) {
      throw new Error('No readable text found. If this is a scanned PDF, export it as a text PDF or DOCX.');
    }
    pendingFile = file;
    pendingKnowledge = undefined;
    renderEditor(parseResumeText(text));
    $('upload-status').textContent = `Read ${file.name}. Check the fields below, then press Save.`;
    $('save-status').textContent = 'Not saved yet. Press Save when the fields look right.';
    chrome.runtime.sendMessage({ type: 'EXTRACT_RESUME_KNOWLEDGE', text })
      .then((reply) => { pendingKnowledge = reply?.knowledge || null; })
      .catch(() => { pendingKnowledge = null; });
  } catch (error) {
    $('upload-status').textContent = '';
    showError(`Could not read this resume: ${error.message}`);
  } finally {
    setBusy($('parse'), false, READ_LABEL);
  }
}

async function onSave(event) {
  event.preventDefault();
  showError('');
  const save = $('save');
  setBusy(save, true, 'Saving...');
  $('save-status').textContent = '';
  try {
    const profile = readForm();
    if (pendingKnowledge !== undefined) profile.knowledge = pendingKnowledge;
    await saveProfile(profile);
    pendingKnowledge = undefined;
    if (pendingFile) {
      const ext = pendingFile.name.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf';
      await saveResumeFile({
        name: pendingFile.name,
        type: MIME[ext],
        base64: await fileToBase64(pendingFile),
      });
      pendingFile = null;
    }
    $('save-status').textContent = 'Saved. Autofill, match score, and LinkedIn market filters updated.';
    chrome.runtime.sendMessage({ type: 'GENERATE_LINKEDIN_QUERIES' }).catch(() => {});
    await refreshResumeName();
  } catch (error) {
    $('save-status').textContent = '';
    showError(`Could not save: ${error.message}`);
  } finally {
    setBusy(save, false, SAVE_LABEL);
  }
}

async function onDelete() {
  if (!confirm('Delete your saved resume and all parsed fields?')) return;
  await clearResume();
  pendingFile = null;
  currentProfile = null;
  $('editor').hidden = true;
  $('save-status').textContent = '';
  $('upload-status').textContent = 'Resume deleted. Upload a new one any time.';
}

async function refreshResumeName() {
  const stored = await getResumeFile();
  $('upload-status').textContent = stored
    ? `Saved resume: ${stored.name}`
    : 'No resume saved yet. Choose a PDF or DOCX above, then press Read resume.';
}

async function init() {
  $('resume-file').addEventListener('change', () => {
    const hasFile = Boolean($('resume-file').files[0]);
    $('parse').disabled = !hasFile;
    showError('');
  });
  $('parse').addEventListener('click', onParse);
  $('editor').addEventListener('submit', onSave);
  $('delete-resume').addEventListener('click', onDelete);
  $('add-experience').addEventListener('click', () => $('experience').append(experienceRow()));
  $('add-education').addEventListener('click', () => $('education').append(educationRow()));
  async function loadProviderKey() {
    const provider = $('ai-provider').value;
    const key = provider === 'openrouter' ? await getOpenRouterApiKey() : await getGeminiApiKey();
    $('gemini-key').value = key;
    $('gemini-key').placeholder = provider === 'openrouter' ? 'sk-or-v1-...' : 'AIza...';
    $('gemini-status').textContent = key ? `${provider === 'openrouter' ? 'OpenRouter' : 'Gemini'} API key configured.` : '';
  }

  $('ai-provider').value = await getAiProvider();
  await loadProviderKey();
  $('ai-provider').addEventListener('change', async () => {
    await saveAiProvider($('ai-provider').value);
    await loadProviderKey();
  });

  $('save-gemini').addEventListener('click', async () => {
    const provider = $('ai-provider').value;
    const key = $('gemini-key').value.trim();
    if (provider === 'openrouter') await saveOpenRouterApiKey(key);
    else await saveGeminiApiKey(key);
    $('gemini-status').textContent = key
      ? `${provider === 'openrouter' ? 'OpenRouter' : 'Gemini'} API key saved locally.`
      : 'API key cleared.';
  });

  const profile = await getProfile();
  if (profile) renderEditor(profile);
  await refreshResumeName();
}

init();
