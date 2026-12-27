import http from 'node:http';

const PORT = Number(process.env.PORT || 4173);

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Senior Full Stack Engineer — Acme Corp | Careers (Test Lab)</title>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "title": "Senior Full Stack Engineer",
    "hiringOrganization": { "@type": "Organization", "name": "Acme Corp" },
    "description": "Build scalable web applications using React, TypeScript, Node.js, PostgreSQL, AWS, and Docker. 4+ years of experience required."
  }
  </script>
  <style>
    :root { --bg: #f8fafc; --card: #ffffff; --border: #cbd5e1; --fg: #0f172a; --muted: #475569; --primary: #0f766e; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 14px/1.5 system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--fg); }
    .layout { max-width: 1120px; margin: 0 auto; padding: 24px 16px 80px; display: grid; grid-template-columns: 1fr 340px; gap: 20px; align-items: start; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 20px; margin-bottom: 16px; }
    h1 { margin: 0 0 6px; font-size: 22px; }
    h2 { margin: 0 0 12px; font-size: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .field { margin-bottom: 14px; position: relative; }
    .field label, .field .lbl { display: block; font-weight: 600; margin-bottom: 4px; font-size: 13px; }
    .req { color: #dc2626; }
    input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input[type="number"], input[type="date"], input[type="month"], select, textarea {
      width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; font: inherit; background: #fff;
    }
    textarea { min-height: 84px; resize: vertical; }
    .ce-box { min-height: 84px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: #fff; outline: none; }
    .ce-box:focus { border-color: var(--primary); }
    .custom-trigger {
      width: 100%; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: #fff;
      text-align: left; cursor: pointer; display: flex; justify-content: space-between; align-items: center; font: inherit;
    }
    .listbox {
      position: absolute; z-index: 9999; left: 0; right: 0; top: 100%; margin-top: 4px; max-height: 190px; overflow-y: auto;
      background: #fff; border: 1px solid var(--border); border-radius: 8px; box-shadow: 0 8px 20px rgba(15,23,42,0.12);
      list-style: none; padding: 4px; margin-bottom: 0;
    }
    .listbox[hidden] { display: none; }
    .listbox [role="option"] { padding: 7px 10px; border-radius: 6px; cursor: pointer; }
    .listbox [role="option"]:hover, .listbox [role="option"][aria-selected="true"] { background: #ccfbf1; color: #115e59; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .chip { background: #e2e8f0; padding: 2px 8px; border-radius: 999px; font-size: 12px; }
    .radio-row { display: flex; gap: 14px; flex-wrap: wrap; }
    .radio-row label { display: inline-flex; align-items: center; gap: 6px; font-weight: 400; cursor: pointer; }
    .btn { padding: 9px 14px; border-radius: 8px; border: 1px solid var(--border); background: #fff; cursor: pointer; font: 600 13px/1 inherit; }
    .btn.primary { background: var(--primary); color: #fff; border-color: var(--primary); }
    .btn-row { display: flex; justify-content: space-between; gap: 10px; margin-top: 12px; }
    .log-box { position: sticky; top: 16px; max-height: 85vh; overflow-y: auto; font: 12px/1.4 ui-monospace, monospace; background: #0f172a; color: #e2e8f0; border-radius: 12px; padding: 14px; }
    .log-box h3 { margin: 0 0 8px; font-size: 13px; color: #5eead4; }
    .log-entry { border-bottom: 1px solid #1e293b; padding: 4px 0; word-break: break-word; }
    .honeypot { position: absolute; left: -9999px; opacity: 0; height: 0; width: 0; }
    .step-badge { display: inline-block; background: #ccfbf1; color: #0f766e; font-weight: 700; padding: 2px 8px; border-radius: 999px; font-size: 12px; margin-bottom: 8px; }
  </style>
</head>
<body>
  <div class="layout">
    <main>
      <div class="card">
        <span class="step-badge" id="step-indicator">Step 1 of 2 — Complex Application Test Lab</span>
        <h1>Apply for Senior Full Stack Engineer</h1>
        <p style="margin:0;color:var(--muted)">Acme Corp · Remote / Hybrid · Requirements: React, TypeScript, Node.js, PostgreSQL, AWS, Docker (4+ years).</p>
      </div>

      <form id="app-form" novalidate>
        <!-- Honeypot -->
        <input class="honeypot" type="text" name="website_trap" aria-label="Do not fill this honeypot" tabindex="-1" />

        <div id="step-1">
          <div class="card">
            <h2>1. Controlled Inputs &amp; Formatted Fields</h2>
            <div class="grid-2">
              <div class="field">
                <label for="first-name">First Name <span class="req">*</span></label>
                <input id="first-name" name="firstName" type="text" required data-controlled="react" />
              </div>
              <div class="field">
                <label for="last-name">Last Name <span class="req">*</span></label>
                <input id="last-name" name="lastName" type="text" required data-controlled="react" />
              </div>
              <div class="field">
                <label for="email">Email Address <span class="req">*</span></label>
                <input id="email" name="email" type="email" required />
              </div>
              <div class="field">
                <label for="phone">Phone Number <span class="req">*</span></label>
                <input id="phone" name="phone" type="tel" required placeholder="+1 (555) 000-0000" />
              </div>
              <div class="field">
                <label for="available-date">Available Start Date</label>
                <input id="available-date" name="startDate" type="date" />
              </div>
              <div class="field">
                <label for="years-exp">Years of Experience <span class="req">*</span></label>
                <input id="years-exp" name="yearsExperience" type="number" min="0" max="50" required />
              </div>
              <div class="field">
                <label for="linkedin">LinkedIn URL</label>
                <input id="linkedin" name="linkedin" type="url" />
              </div>
              <div class="field">
                <label for="portfolio">Portfolio / GitHub URL</label>
                <input id="portfolio" name="website" type="url" />
              </div>
            </div>
          </div>

          <div class="card">
            <h2>2. Native &amp; Custom Dropdowns (All Patterns)</h2>
            <div class="grid-2">
              <!-- Native select with empty-value meaningful options -->
              <div class="field">
                <label for="degree-select">Highest Degree (Native Select)</label>
                <select id="degree-select" name="degree">
                  <option value="">-- Select Degree --</option>
                  <option value="">High School</option>
                  <option value="">Bachelor's</option>
                  <option value="">Master's</option>
                  <option value="">PhD</option>
                </select>
              </div>

              <!-- Native multi-select -->
              <div class="field">
                <label for="skills-multi">Core Skills (Native Multi-Select)</label>
                <select id="skills-multi" name="skills" multiple size="4">
                  <option value="react">React</option>
                  <option value="ts">TypeScript</option>
                  <option value="node">Node.js</option>
                  <option value="python">Python</option>
                  <option value="postgres">PostgreSQL</option>
                  <option value="aws">AWS</option>
                  <option value="docker">Docker</option>
                </select>
              </div>

              <!-- Button aria-haspopup="listbox" (Cascading parent: Country) -->
              <div class="field">
                <span class="lbl" id="country-lbl">Country (Button Listbox) <span class="req">*</span></span>
                <button type="button" class="custom-trigger" id="country-btn" aria-labelledby="country-lbl" aria-haspopup="listbox" aria-expanded="false" aria-controls="country-list">
                  <span id="country-val">Select country...</span><span>▾</span>
                </button>
                <ul id="country-list" class="listbox" role="listbox" hidden>
                  <li role="option" data-val="India">India</li>
                  <li role="option" data-val="United States">United States</li>
                  <li role="option" data-val="United Kingdom">United Kingdom</li>
                </ul>
              </div>

              <!-- Input readonly dropdown (Cascading child: State, populated only after Country) -->
              <div class="field">
                <label for="state-input">State / Region (Readonly Input Cascading)</label>
                <input id="state-input" type="text" readonly aria-expanded="false" aria-controls="state-list" placeholder="Select country first..." />
                <ul id="state-list" class="listbox" role="listbox" hidden></ul>
              </div>

              <!-- Select2 widget: visible span holds a "Select an option" placeholder; a hidden native select holds the real value -->
              <div class="field">
                <label id="seniority-lbl" for="seniority-native">Seniority Level <span class="req">*</span></label>
                <span class="select2-selection select2-selection--single" id="seniority-select2" role="combobox" tabindex="0" aria-labelledby="seniority-lbl" aria-haspopup="true" aria-expanded="false" aria-required="true" required="true" aria-invalid="true">
                  <span class="select2-selection__rendered" id="select2-seniority-container" role="textbox" aria-readonly="true" tabindex="-1"><span class="select2-selection__placeholder">Select an option</span></span>
                  <span class="select2-selection__arrow" role="presentation"><b role="presentation"></b></span>
                </span>
                <select id="seniority-native" name="seniority" hidden>
                  <option value="">Select an option</option>
                  <option value="mid">Mid-level</option>
                  <option value="senior">Senior</option>
                  <option value="staff">Staff</option>
                </select>
                <ul id="seniority-list" class="listbox" role="listbox" hidden>
                  <li role="option" data-val="mid">Mid-level</li>
                  <li role="option" data-val="senior">Senior</li>
                  <li role="option" data-val="staff">Staff</li>
                </ul>
              </div>

              <!-- Custom multi-select combobox -->
              <div class="field">
                <span class="lbl" id="custom-skills-lbl">Technical Skills (Custom Multi-Select)</span>
                <div id="custom-skills-combo" class="custom-trigger" role="combobox" tabindex="0" aria-labelledby="custom-skills-lbl" aria-haspopup="listbox" aria-expanded="false" aria-multiselectable="true" aria-controls="custom-skills-list">
                  <span>Choose skills...</span><span>▾</span>
                </div>
                <div class="chips" id="custom-skills-chips"></div>
                <ul id="custom-skills-list" class="listbox" role="listbox" hidden>
                  <li role="option">React</li>
                  <li role="option">TypeScript</li>
                  <li role="option">Node.js</li>
                  <li role="option">PostgreSQL</li>
                  <li role="option">Docker</li>
                </ul>
              </div>

              <!-- Async Typeahead -->
              <div class="field">
                <label for="city-typeahead">City (Async Typeahead — 350ms delay)</label>
                <input id="city-typeahead" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="city-list" placeholder="Type city (e.g. Bengaluru, San Francisco)..." />
                <ul id="city-list" class="listbox" role="listbox" hidden></ul>
              </div>
            </div>
          </div>

          <div class="card">
            <h2>3. Shadow DOM, Radios, Checkboxes &amp; Repeatable Experience</h2>
            <shadow-job-field id="shadow-field"></shadow-job-field>

            <div class="grid-2">
              <div class="field">
                <span class="lbl">Are you willing to relocate? <span class="req">*</span></span>
                <div class="radio-row">
                  <label><input type="radio" name="relocate" value="Yes" /> Yes</label>
                  <label><input type="radio" name="relocate" value="No" /> No</label>
                </div>
              </div>
              <div class="field">
                <span class="lbl">Preferred Work Mode</span>
                <div class="radio-row">
                  <label><input type="checkbox" name="work_mode" value="Remote" /> Remote</label>
                  <label><input type="checkbox" name="work_mode" value="Hybrid" /> Hybrid</label>
                  <label><input type="checkbox" name="work_mode" value="Onsite" /> Onsite</label>
                </div>
              </div>
            </div>

            <div id="experience-list">
              <div class="exp-item" style="border-top:1px solid #e2e8f0;padding-top:12px;margin-top:8px;">
                <div class="grid-2">
                  <div class="field">
                    <label>Company</label>
                    <input type="text" name="exp_company_0" />
                  </div>
                  <div class="field">
                    <label>Job Title</label>
                    <input type="text" name="exp_title_0" />
                  </div>
                </div>
                <div class="field">
                  <label>Role Description</label>
                  <textarea name="exp_desc_0" placeholder="Describe your role and responsibilities"></textarea>
                </div>
              </div>
            </div>
            <button type="button" class="btn" id="add-exp-btn">+ Add Experience</button>
          </div>

          <div class="btn-row">
            <span></span>
            <button type="button" class="btn primary" id="next-step-btn">Next: Final Questions →</button>
          </div>
        </div>

        <div id="step-2" hidden>
          <div class="card">
            <h2>4. Rich Text, Resume &amp; Sensitive Fields</h2>
            <div class="field">
              <label for="why-us">Why do you want to work at Acme Corp?</label>
              <textarea id="why-us" name="whyUs"></textarea>
            </div>
            <div class="field">
              <span class="lbl" id="ce-lbl">Cover Letter / Additional Notes (ContentEditable)</span>
              <div id="cover-letter-ce" class="ce-box" contenteditable="true" role="textbox" aria-labelledby="ce-lbl"></div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label for="salary">Expected Salary (Sensitive / Memory Test)</label>
                <input id="salary" name="salary" type="text" />
              </div>
              <div class="field">
                <label for="resume-upload">Upload Resume (PDF/DOCX)</label>
                <input id="resume-upload" name="resume" type="file" accept=".pdf,.docx" />
              </div>
            </div>
          </div>

          <div class="btn-row">
            <button type="button" class="btn" id="prev-step-btn">← Back</button>
            <button type="submit" class="btn primary" id="submit-btn">Submit Application</button>
          </div>
        </div>
      </form>

      <div class="card" id="submitted-banner" hidden style="border-color:#0f766e;background:#f0fdfa;">
        <h2>Application Submitted Successfully!</h2>
        <p id="submitted-summary"></p>
      </div>
    </main>

    <aside class="log-box">
      <h3>Live DOM &amp; Event Inspector</h3>
      <div id="event-log"></div>
    </aside>
  </div>

  <script>
    const logEl = document.getElementById('event-log');
    function log(msg) {
      const div = document.createElement('div');
      div.className = 'log-entry';
      div.textContent = new Date().toLocaleTimeString() + ' · ' + msg;
      logEl.prepend(div);
    }

    window.addEventListener('message', (e) => {
      if (e?.data?.source === 'jmd-debug' && e.data.msg) log(e.data.msg);
    });

    // Track all input/change/click events on form controls
    document.getElementById('app-form').addEventListener('input', (e) => {
      const t = e.target;
      log('INPUT ' + (t.id || t.name || t.tagName) + ' = "' + (t.value || t.innerText || '').slice(0, 40) + '"');
    }, true);
    document.getElementById('app-form').addEventListener('change', (e) => {
      const t = e.target;
      log('CHANGE ' + (t.id || t.name || t.tagName) + ' = "' + (t.value || '') + '"');
    }, true);

    // Simulated React controlled input: rejects naive el.value = x without InputEvent
    document.querySelectorAll('[data-controlled="react"]').forEach((input) => {
      let lastTrusted = '';
      input.addEventListener('input', () => { lastTrusted = input.value; });
      input.addEventListener('blur', () => {
        if (input.value !== lastTrusted) {
          log('ROLLBACK on ' + input.id + ' (no input event fired!)');
          input.value = lastTrusted;
        }
      });
    });

    // Cascading Country -> State
    const STATES = {
      'India': ['Maharashtra', 'Karnataka', 'Delhi', 'Telangana'],
      'United States': ['California', 'New York', 'Texas', 'Washington'],
      'United Kingdom': ['London', 'Manchester', 'Edinburgh'],
    };
    const countryBtn = document.getElementById('country-btn');
    const countryList = document.getElementById('country-list');
    const stateInput = document.getElementById('state-input');
    const stateList = document.getElementById('state-list');

    countryBtn.addEventListener('click', () => {
      const open = countryList.hidden;
      countryList.hidden = !open;
      countryBtn.setAttribute('aria-expanded', String(open));
    });
    countryList.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      const val = opt.dataset.val;
      document.getElementById('country-val').textContent = val;
      countryList.hidden = true;
      countryBtn.setAttribute('aria-expanded', 'false');
      log('COUNTRY SELECTED: ' + val);
      // Populate states asynchronously
      stateList.innerHTML = '';
      stateInput.value = '';
      stateInput.placeholder = 'Select state...';
      setTimeout(() => {
        (STATES[val] || []).forEach((st) => {
          const li = document.createElement('li');
          li.setAttribute('role', 'option');
          li.textContent = st;
          stateList.appendChild(li);
        });
        log('STATES POPULATED for ' + val + ' (' + (STATES[val] || []).length + ')');
      }, 150);
    });

    stateInput.addEventListener('click', () => {
      if (!stateList.children.length) return;
      const open = stateList.hidden;
      stateList.hidden = !open;
      stateInput.setAttribute('aria-expanded', String(open));
    });
    stateList.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      stateInput.value = opt.textContent;
      stateList.hidden = true;
      stateInput.setAttribute('aria-expanded', 'false');
      log('STATE SELECTED: ' + opt.textContent);
    });

    // Select2 widget: opening the span shows the list; picking an option updates the rendered text and the hidden native select.
    const s2Box = document.getElementById('seniority-select2');
    const s2List = document.getElementById('seniority-list');
    const s2Native = document.getElementById('seniority-native');
    const s2Rendered = document.getElementById('select2-seniority-container');
    s2Box.addEventListener('click', () => {
      const open = s2List.hidden;
      s2List.hidden = !open;
      s2Box.setAttribute('aria-expanded', String(open));
    });
    s2List.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      s2Native.value = opt.dataset.val;
      s2Rendered.textContent = opt.textContent;
      s2Box.setAttribute('aria-invalid', 'false');
      s2List.hidden = true;
      s2Box.setAttribute('aria-expanded', 'false');
      log('SELECT2 SELECTED: ' + opt.textContent);
    });

    // Custom multi-select combobox
    const skillsCombo = document.getElementById('custom-skills-combo');
    const skillsList = document.getElementById('custom-skills-list');
    const skillsChips = document.getElementById('custom-skills-chips');
    const chosenSkills = new Set();
    skillsCombo.addEventListener('click', () => {
      const open = skillsList.hidden;
      skillsList.hidden = !open;
      skillsCombo.setAttribute('aria-expanded', String(open));
    });
    skillsList.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      const v = opt.textContent.trim();
      if (chosenSkills.has(v)) chosenSkills.delete(v);
      else chosenSkills.add(v);
      opt.setAttribute('aria-selected', String(chosenSkills.has(v)));
      skillsChips.innerHTML = '';
      chosenSkills.forEach((s) => {
        const span = document.createElement('span');
        span.className = 'chip';
        span.textContent = s;
        skillsChips.appendChild(span);
      });
      log('MULTI-SKILL TOGGLED: ' + [...chosenSkills].join(', '));
    });

    // Async Typeahead
    const cityInput = document.getElementById('city-typeahead');
    const cityList = document.getElementById('city-list');
    const CITIES = ['Bengaluru', 'Mumbai', 'Pune', 'Hyderabad', 'San Francisco', 'New York', 'London', 'Seattle'];
    let cityTimer = null;
    cityInput.addEventListener('input', () => {
      clearTimeout(cityTimer);
      const q = cityInput.value.trim().toLowerCase();
      if (q.length < 2) { cityList.hidden = true; return; }
      cityTimer = setTimeout(() => {
        const hits = CITIES.filter((c) => c.toLowerCase().includes(q));
        cityList.innerHTML = '';
        hits.forEach((c) => {
          const li = document.createElement('li');
          li.setAttribute('role', 'option');
          li.textContent = c;
          cityList.appendChild(li);
        });
        cityList.hidden = hits.length === 0;
        cityInput.setAttribute('aria-expanded', String(hits.length > 0));
      }, 350);
    });
    cityList.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      cityInput.value = opt.textContent;
      cityList.hidden = true;
      cityInput.setAttribute('aria-expanded', 'false');
      log('CITY TYPEAHEAD SELECTED: ' + opt.textContent);
    });

    // Shadow DOM field
    class ShadowJobField extends HTMLElement {
      connectedCallback() {
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.innerHTML = \`
          <style>
            .wrap { margin-bottom: 14px; }
            label { display: block; font-weight: 600; margin-bottom: 4px; font-size: 13px; }
            input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; box-sizing: border-box; }
          </style>
          <div class="wrap">
            <label for="shadow-github">GitHub Profile (Inside Shadow DOM)</label>
            <input id="shadow-github" name="github" type="url" placeholder="https://github.com/..." />
          </div>
        \`;
        shadow.querySelector('input').addEventListener('input', (e) => log('SHADOW INPUT github = "' + e.target.value + '"'));
      }
    }
    customElements.define('shadow-job-field', ShadowJobField);

    // Repeatable Experience
    let expIdx = 1;
    document.getElementById('add-exp-btn').addEventListener('click', () => {
      const div = document.createElement('div');
      div.className = 'exp-item';
      div.style = 'border-top:1px solid #e2e8f0;padding-top:12px;margin-top:8px;';
      div.innerHTML = \`
        <div class="grid-2">
          <div class="field"><label>Company</label><input type="text" name="exp_company_\${expIdx}" /></div>
          <div class="field"><label>Job Title</label><input type="text" name="exp_title_\${expIdx}" /></div>
        </div>
        <div class="field"><label>Role Description</label><textarea name="exp_desc_\${expIdx}"></textarea></div>
      \`;
      document.getElementById('experience-list').appendChild(div);
      log('ADDED EXPERIENCE SECTION #' + expIdx);
      expIdx++;
    });

    // Multi-step Wizard
    document.getElementById('next-step-btn').addEventListener('click', () => {
      document.getElementById('step-1').hidden = true;
      document.getElementById('step-2').hidden = false;
      document.getElementById('step-indicator').textContent = 'Step 2 of 2 — Final Questions';
      log('ADVANCED TO STEP 2');
    });
    document.getElementById('prev-step-btn').addEventListener('click', () => {
      document.getElementById('step-2').hidden = true;
      document.getElementById('step-1').hidden = false;
      document.getElementById('step-indicator').textContent = 'Step 1 of 2 — Complex Application Test Lab';
      log('RETURNED TO STEP 1');
    });

    document.getElementById('app-form').addEventListener('submit', (e) => {
      e.preventDefault();
      document.getElementById('submitted-banner').hidden = false;
      document.getElementById('submitted-summary').textContent =
        'Form submitted at ' + new Date().toLocaleTimeString() + ' — check the Live Inspector for all events.';
      log('FORM SUBMITTED!');
    });
  </script>
</body>
</html>
`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`JobMeDaddy Test Lab running at http://127.0.0.1:${PORT}/`);
});
