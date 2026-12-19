// Markup and styles for the injected side panel. They live inside a shadow root, so host-page CSS
// can't reach them and these rules can't leak into the page.
// The host element is 0px wide; the panel and its handle hang off its right edge and slide in/out.
export const PANEL_CSS = `
:host {
  --panel-w: clamp(300px, 24vw, 380px);
  color-scheme: light;
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }

.tab {
  position: absolute;
  top: 40%;
  right: 0;
  width: 32px;
  height: 150px;
  padding: 0;
  border: 1px solid #1e40af;
  border-right: none;
  border-radius: 8px 0 0 8px;
  background: #1d4ed8;
  color: #fff;
  cursor: pointer;
  font: 600 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: 0.04em;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  transition: right 250ms ease;
}
:host(.jmd-open) .tab { right: var(--panel-w); }

.panel {
  position: absolute;
  top: 0;
  right: 0;
  height: 100vh;
  width: var(--panel-w);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
  color: #1f2937;
  border-left: 1px solid #d1d5db;
  box-shadow: -4px 0 16px rgba(0, 0, 0, 0.15);
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif;
  transform: translateX(100%);
  visibility: hidden;
  transition: transform 250ms ease, visibility 250ms;
}
:host(.jmd-open) .panel { transform: translateX(0); visibility: visible; }

@media (prefers-reduced-motion: reduce) {
  .tab, .panel { transition: none; }
}

header {
  flex: 0 0 auto;
  padding: 12px 14px;
  border-bottom: 1px solid #e5e7eb;
  background: #ffffff;
}
.header-top { display: flex; align-items: center; justify-content: space-between; }
header .status { margin: 4px 0 0; }
header .link { margin-top: 2px; font-size: 12px; }

.body { flex: 1 1 auto; min-height: 0; overflow-y: auto; }

.footer {
  flex: 0 0 auto;
  padding: 10px 14px 12px;
  border-top: 1px solid #e5e7eb;
  background: #ffffff;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.06);
}
.footer .primary { padding: 11px 12px; font-size: 14px; }
.footer .error { padding: 0 0 8px; }
.footer .hint { margin: 0 0 8px; }

.badge {
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-size: 11px;
  font-weight: 600;
  vertical-align: middle;
}
.responsibilities { margin-top: 10px; }
.responsibilities summary { padding: 2px 0; font-weight: 600; color: #374151; font-size: 12px; cursor: pointer; }
.responsibilities ul { margin-top: 4px; }
h1 { margin: 0; font-size: 15px; }
h2 { margin: 0 0 6px; font-size: 13px; }
h3 { margin: 10px 0 4px; font-size: 12px; color: #374151; }
p { margin: 4px 0; }
ul { margin: 4px 0; padding-left: 18px; }
li { margin: 2px 0; overflow-wrap: anywhere; }

.card { padding: 12px 14px; border-bottom: 1px solid #e5e7eb; }
.muted { color: #6b7280; }
.error { margin: 0; padding: 10px 14px; color: #b91c1c; }

.primary {
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 6px;
  background: #1d4ed8;
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.primary:disabled { background: #9ca3af; cursor: not-allowed; }
.link {
  padding: 0;
  border: 0;
  background: none;
  color: #1d4ed8;
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
.icon {
  padding: 0 4px;
  border: 0;
  background: none;
  color: #374151;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.score-header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.score-number { font-size: 32px; font-weight: 700; }
.score-label { font-weight: 600; color: #1d4ed8; }
.score-strong { --score: #15803d; }
.score-good { --score: #1d4ed8; }
.score-partial { --score: #b45309; }
.score-weak { --score: #b91c1c; }
.score-header .score-number, .score-header .score-label, .listing-score { color: var(--score, #374151); }
.score-unknown { color: #6b7280; }
.spacer { margin-top: 10px; }

.section-title { font-weight: 600; font-size: 13px; cursor: pointer; }
.section-title:focus-visible, .link:focus-visible, .primary:focus-visible, .icon:focus-visible, .tab:focus-visible {
  outline: 2px solid #1d4ed8;
  outline-offset: 2px;
}
.primary.secondary { background: #eef2ff; color: #1d4ed8; border: 1px solid #c7d2fe; margin-top: 8px; }
.primary.secondary:disabled { background: #f3f4f6; color: #9ca3af; border-color: #e5e7eb; }

.listing-list { list-style: none; padding: 0; margin: 8px 0 0; }
.listing-item { display: flex; gap: 10px; padding: 8px 0; border-top: 1px solid #f3f4f6; }
.listing-item:first-child { border-top: 0; }
.listing-score {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 2px solid currentColor;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}
.listing-body { min-width: 0; flex: 1; }
.listing-title { font-weight: 600; color: #1f2937; overflow-wrap: anywhere; }
a.listing-title:hover { color: #1d4ed8; }
.listing-matched { color: #15803d; }
.filter-row { display: flex; flex-direction: column; gap: 6px; margin: 8px 0; font-size: 12px; color: #374151; }
.filter-row label { display: flex; flex-direction: column; gap: 3px; }
.filter-row label:has(input[type="checkbox"]) { flex-direction: row; align-items: center; gap: 6px; }
.filter-note { margin: 0 0 6px; font-size: 12px; color: #6b7280; }
.listing-hidden { opacity: 0.45; }
.skill-gap { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #e5e7eb; }
.skill-gap h3 { margin: 0 0 4px; font-size: 13px; }
.skill-gap p { margin: 0 0 6px; font-size: 12px; color: #4b5563; }
.skill-gap-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }

.status { margin: 0 0 6px; font-size: 12px; }
.status.ok { color: #15803d; }
.status.warn { color: #b45309; }
.loading { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; color: #6b7280; }
.spinner {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border: 2px solid #c7d2fe;
  border-top-color: #1d4ed8;
  border-radius: 50%;
  animation: spin 800ms linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .spinner { animation: none; }
  .meter-fill { transition: none; }
}
.chip-type {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef2ff;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 600;
}
.hint { margin: 6px 0 0; font-size: 12px; }

.meter { margin: 8px 0; }
.meter-head { display: flex; justify-content: space-between; font-weight: 600; }
.meter-track { height: 6px; margin-top: 4px; border-radius: 3px; background: #e5e7eb; overflow: hidden; }
.meter-fill { height: 100%; width: 0; border-radius: 3px; background: var(--score, #9ca3af); transition: width 300ms ease; }
.meter .muted { margin: 3px 0 0; font-size: 12px; }

.chips { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; padding: 0; list-style: none; }
.chips li { margin: 0; }
.chip { padding: 2px 8px; border-radius: 999px; font-size: 11px; background: #f3f4f6; color: #374151; }
.chip-match { background: #dcfce7; color: #166534; }
.chip-missing { background: #fee2e2; color: #991b1b; }
.chip-transfer { background: #fef3c7; color: #92400e; }

.report-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0; text-align: center; }
.report-cell { display: flex; flex-direction: column; padding: 6px 2px; border-radius: 6px; background: #f9fafb; font-size: 11px; }
.report-count { font-size: 18px; font-weight: 700; color: #1f2937; }
.report-section { margin: 6px 0; }
.report-section summary { padding: 4px 0; font-weight: 600; cursor: pointer; }
.report-section summary:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }

.learned-row { padding: 8px 0; border-top: 1px solid #f3f4f6; }
.learned-row:first-of-type { border-top: 0; }
.learned-label { font-weight: 600; overflow-wrap: anywhere; }
.learned-value { margin: 2px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.learned-editor, .learned-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
.tracker { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #e5e7eb; }
.tracked-row { display: flex; flex-direction: column; gap: 6px; }
.tracked-row p { margin: 0; }
.history { margin: 8px 0 0; padding: 8px; border-radius: 6px; background: #f9fafb; font-size: 12px; color: #374151; }
.select {
  width: 100%;
  padding: 5px 6px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  background: #fff;
  font: inherit;
}
.select:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 1px; }
.rate-block { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; margin-bottom: 4px; }
.rate-number { font-size: 30px; font-weight: 700; color: #1d4ed8; }
.band-list { list-style: none; margin: 4px 0; padding: 0; font-size: 12px; }
.band-list li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid #f3f4f6; }
.app-list { list-style: none; margin: 4px 0; padding: 0; }
.app-row { display: flex; flex-direction: column; gap: 6px; padding: 8px 0; border-top: 1px solid #f3f4f6; }
.app-row:first-child { border-top: 0; }
.app-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.app-title { min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.app-title p { margin: 2px 0 0; font-size: 12px; font-weight: 400; }
.link.danger { color: #b91c1c; flex: 0 0 auto; }
.learned-editor textarea {
  flex-basis: 100%;
  width: 100%;
  padding: 6px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  font: inherit;
  resize: vertical;
}
`;

export const PANEL_HTML = `
<button class="tab" type="button" aria-expanded="false" title="Show or hide JobMeDaddy"><span id="tab-label">JobMeDaddy</span></button>
<aside class="panel" aria-label="JobMeDaddy">
  <header>
    <div class="header-top">
      <h1>JobMeDaddy</h1>
      <button class="icon" type="button" id="close" aria-label="Hide panel">&times;</button>
    </div>
    <p id="resume-status" class="status" role="status"></p>
    <button class="link" type="button" id="reupload">Re-upload resume</button>
  </header>

  <div class="body">
    <div class="card">
      <p id="status" class="loading" role="status" hidden><span class="spinner" aria-hidden="true"></span><span id="status-text"></span></p>
      <p id="page-type" class="chip-type" hidden></p>
      <div id="job" hidden></div>
      <div id="score" hidden></div>
    </div>

    <div class="card" id="apply-card" hidden>
      <h2>This application</h2>
      <div id="fill-report" hidden></div>
      <div id="tracker" class="tracker" hidden></div>
    </div>

    <div class="card" id="listings-card" hidden>
      <h2>Job search results</h2>
      <button class="primary secondary" type="button" id="rank">Sort by match</button>
      <div class="filter-row">
        <label>Minimum match
          <select class="select" id="filter-min">
            <option value="0">Show all</option>
            <option value="40">40+ (Partial)</option>
            <option value="60">60+ (Good)</option>
            <option value="80">80+ (Strong)</option>
          </select>
        </label>
        <label><input type="checkbox" id="filter-applied"> Hide jobs I applied to</label>
      </div>
      <div id="listings" hidden></div>
    </div>

    <details class="card" id="results-card" open>
      <summary class="section-title">Your results</summary>
      <div id="results"></div>
    </details>

    <details class="card" id="learned-card" open>
      <summary class="section-title">Review learned fields <span id="learned-badge" class="badge" hidden></span></summary>
      <div id="learned"></div>
    </details>
  </div>

  <footer class="footer">
    <p id="error" class="error" role="alert" hidden></p>
    <p id="autofill-hint" class="hint muted" hidden>Add your resume first. Autofill needs it.</p>
    <button class="primary" type="button" id="autofill" disabled>Autofill this application</button>
  </footer>
</aside>
`;
