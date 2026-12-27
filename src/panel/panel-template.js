// Markup and styles for the injected side panel. They live inside a shadow root, so host-page CSS
// can't reach them and these rules can't leak into the page.
export const PANEL_CSS = `
:host {
  --panel-w: clamp(320px, 26vw, 396px);
  --color-primary: #0D9488;
  --color-primary-hover: #0F766E;
  --color-secondary: #14B8A6;
  --color-accent: #EA580C;
  --color-on-accent: #000000;
  --color-bg: #F0FDFA;
  --color-fg: #134E4A;
  --color-card: #FFFFFF;
  --color-muted: #E8F1F4;
  --color-muted-fg: #475569;
  --color-border: #99F6E4;
  --color-border-subtle: #CBD5E1;
  --color-destructive: #DC2626;
  --color-ring: #0D9488;
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.12);
  color-scheme: light;
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }

button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--color-ring);
  outline-offset: 2px;
}

.tab {
  position: absolute;
  top: 40%;
  right: 0;
  width: 34px;
  height: 156px;
  padding: 0;
  border: 1px solid #0F766E;
  border-right: none;
  border-radius: 10px 0 0 10px;
  background: var(--color-primary);
  color: #FFFFFF;
  cursor: pointer;
  font: 600 12px/1 "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: 0.04em;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  box-shadow: var(--shadow-md);
  transition: right 220ms ease, background-color 180ms ease;
}
.tab:hover { background: var(--color-primary-hover); }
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
  background: var(--color-bg);
  color: var(--color-fg);
  border-left: 1px solid var(--color-border);
  box-shadow: -8px 0 24px rgba(15, 23, 42, 0.14);
  font: 13px/1.5 "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  transform: translateX(100%);
  visibility: hidden;
  transition: transform 220ms ease, visibility 220ms;
}
:host(.jmd-open) .panel { transform: translateX(0); visibility: visible; }

@media (prefers-reduced-motion: reduce) {
  .tab, .panel, .meter-fill, .primary, .secondary { transition: none !important; }
  .spinner, .todo-spinner { animation: none !important; }
}

header {
  flex: 0 0 auto;
  padding: 12px 14px 10px;
  background: var(--color-card);
  border-bottom: 1px solid var(--color-border);
}
.header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
}
.brand-mark {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--color-primary);
  color: #FFFFFF;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
h1 { margin: 0; font-size: 15px; font-weight: 700; color: var(--color-fg); letter-spacing: -0.01em; }
h2 { margin: 0 0 8px; font-size: 14px; font-weight: 700; color: var(--color-fg); }
h3 { margin: 10px 0 4px; font-size: 11px; font-weight: 700; color: var(--color-muted-fg); text-transform: uppercase; letter-spacing: 0.05em; }

.subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #F1F5F9;
}
.tabs {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  padding: 8px 12px;
  background: var(--color-card);
  border-bottom: 1px solid var(--color-border-subtle);
  flex: 0 0 auto;
}
.tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 4px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--color-muted-fg);
  font: 600 11.5px/1.2 inherit;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}
.tab-btn:hover { background: var(--color-bg); color: var(--color-fg); }
.tab-btn[aria-selected="true"] {
  background: var(--color-bg);
  color: var(--color-primary);
  border-color: var(--color-border);
}

.body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 14px;
}
.footer {
  flex: 0 0 auto;
  padding: 12px 14px;
  background: var(--color-card);
  border-top: 1px solid var(--color-border);
}

.card {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid var(--color-border-subtle);
  border-radius: 12px;
  background: var(--color-card);
  box-shadow: var(--shadow-sm);
}

.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--color-border-subtle);
  border-radius: 8px;
  background: var(--color-card);
  color: var(--color-muted-fg);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.icon:hover { background: var(--color-bg); color: var(--color-fg); }

.link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: 600 12px/1.3 inherit;
  cursor: pointer;
  text-decoration: none;
}
.link:hover { text-decoration: underline; }
.link.danger { color: var(--color-destructive); flex: 0 0 auto; }

.primary {
  width: 100%;
  min-height: 42px;
  padding: 10px 16px;
  border: 0;
  border-radius: 10px;
  background: var(--color-accent);
  color: var(--color-on-accent);
  font: 700 13px/1.2 inherit;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: opacity 150ms ease, transform 150ms ease;
}
.primary:hover:not(:disabled) { opacity: 0.92; transform: translateY(-1px); }
.primary:disabled { opacity: 0.45; cursor: not-allowed; }
.primary.secondary {
  background: var(--color-card);
  color: var(--color-fg);
  border: 1.5px solid var(--color-primary);
  min-height: 36px;
}
.primary.secondary:hover:not(:disabled) { background: var(--color-bg); }

.small {
  padding: 4px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: 7px;
  background: var(--color-card);
  color: var(--color-fg);
  font: 600 12px/1.3 inherit;
  cursor: pointer;
}
.small:hover { background: var(--color-bg); border-color: var(--color-primary); }
.small.confirm { background: #CCFBF1; border-color: var(--color-primary); color: var(--color-fg); }

.muted { color: var(--color-muted-fg); }
.error {
  margin: 0 0 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #FECACA;
  background: #FEF2F2;
  color: var(--color-destructive);
  font-size: 12px;
  font-weight: 500;
}

.job-title { font-size: 14px; font-weight: 700; color: var(--color-fg); overflow-wrap: anywhere; }
.job-meta { margin: 2px 0 0; color: var(--color-muted-fg); font-size: 12px; overflow-wrap: anywhere; }
.facts { margin: 8px 0 0; padding: 0; list-style: none; }
.facts li { padding: 3px 0; font-size: 12px; overflow-wrap: anywhere; }

.filter-row {
  display: grid;
  gap: 8px;
  margin-top: 10px;
  padding: 10px;
  border-radius: 10px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  font-size: 12px;
}
.filter-row label { display: flex; flex-direction: column; gap: 4px; color: var(--color-muted-fg); font-weight: 600; }
.filter-row label:has(input[type="checkbox"]) {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  color: var(--color-fg);
  cursor: pointer;
}
.select {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: 7px;
  background: var(--color-card);
  color: var(--color-fg);
  font: 12px/1.3 inherit;
}

.listing-row { padding: 8px 0; border-top: 1px solid #F1F5F9; }
.listing-row:first-child { border-top: 0; }
.listing-row.hidden { opacity: 0.45; }
.listing-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.score-header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.score-number { font-size: 32px; font-weight: 700; }
.score-label { font-weight: 600; }
.score-strong { --score: #15803d; }
.score-good { --score: #1d4ed8; }
.score-partial { --score: #b45309; }
.score-weak { --score: #b91c1c; }
.score-header .score-number, .score-header .score-label, .listing-score { color: var(--score, var(--color-muted-fg)); }
.score-unknown { color: var(--color-muted-fg); }
.listing-title { font-weight: 600; overflow-wrap: anywhere; }
.listing-meta { margin: 2px 0 0; font-size: 12px; color: var(--color-muted-fg); overflow-wrap: anywhere; }
.skill-gap-note { margin: 6px 0 4px; font-size: 12px; }
.skill-gap-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }

.status { margin: 0; font-size: 12px; font-weight: 600; }
.status.ok { color: #0F766E; }
.status.warn { color: #B45309; }
.loading { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; color: var(--color-muted-fg); }
.spinner {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border: 2px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 800ms linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.chip-type {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 700;
}
.hint { margin: 0 0 8px; font-size: 12px; }

.meter { margin: 8px 0; }
.meter-head { display: flex; justify-content: space-between; font-weight: 700; font-size: 12px; }
.meter-track { height: 7px; margin-top: 4px; border-radius: 999px; background: #E2E8F0; overflow: hidden; }
.meter-fill { height: 100%; width: 0; border-radius: 999px; background: var(--score, #94A3B8); transition: width 260ms ease; }
.meter .muted { margin: 3px 0 0; font-size: 12px; }

.chips { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; padding: 0; list-style: none; }
.chips li { margin: 0; }
.chip { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; background: #F1F5F9; color: #334155; }
.chip-match { background: #CCFBF1; color: #115E59; }
.chip-missing { background: #FEE2E2; color: #991B1B; }
.chip-transfer { background: #FEF3C7; color: #92400E; }

.report-summary { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin: 8px 0; text-align: center; }
.report-cell { display: flex; flex-direction: column; padding: 6px 2px; border-radius: 8px; background: #F8FAFC; border: 1px solid #E2E8F0; font-size: 11px; }
.report-count { font-size: 17px; font-weight: 700; color: var(--color-fg); }
.report-section { margin: 6px 0; }
.report-section summary { padding: 4px 0; font-weight: 600; cursor: pointer; }

.apply-progress { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 4px 8px; margin: 4px 0 10px; }
.apply-ai-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: -2px 0 8px; }
.apply-ai-row .muted { margin: 0; }
.apply-ai-row button { margin: 0; flex: 0 0 auto; }
.apply-progress-title { font-size: 12px; font-weight: 700; }
.apply-progress-rate { font-size: 12px; font-weight: 700; color: var(--color-primary); }
.apply-progress-track { grid-column: 1 / -1; height: 8px; border-radius: 999px; background: #E2E8F0; overflow: hidden; }
.apply-progress-fill { height: 100%; min-width: 0; border-radius: 999px; background: var(--color-primary); transition: width 260ms ease; }
.todo-list { list-style: none; margin: 0 0 10px; padding: 0; border-top: 1px solid #F1F5F9; }
.todo-item { display: flex; align-items: flex-start; gap: 8px; min-height: 38px; padding: 8px 2px; border-bottom: 1px solid #F1F5F9; }
.todo-marker { flex: 0 0 18px; width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: #F1F5F9; color: var(--color-muted-fg); font-size: 12px; font-weight: 800; }
.todo-success .todo-marker { background: #CCFBF1; color: #115E59; }
.todo-failed .todo-marker { background: #FEE2E2; color: #991B1B; }
.todo-needs_review .todo-marker { background: #FEF3C7; color: #92400E; }
.todo-item.todo-needs_review { background: #FFF7ED; border-left: 3px solid #f97316; padding-left: 6px; border-radius: 4px; }
.todo-item.todo-success { background: #F0FDF4; border-left: 3px solid #16a34a; padding-left: 6px; border-radius: 4px; }
.todo-item.todo-failed { background: #FEF2F2; border-left: 3px solid #dc2626; padding-left: 6px; border-radius: 4px; }
.todo-item.todo-jump { cursor: pointer; }
.todo-item.todo-jump:hover, .todo-item.todo-jump:focus-visible { background: #FFEDD5; outline: none; }
.todo-jump-hint { display: block; color: #C2410C; font-weight: 600; }
.todo-skipped .todo-marker { background: #E2E8F0; color: #475569; }
.todo-spinner { flex: 0 0 18px; width: 18px; height: 18px; border: 2px solid #E2E8F0; border-top-color: var(--color-primary); border-radius: 50%; animation: spin 800ms linear infinite; }
.fill-ring { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 4px 0 14px; }
.fill-ring-wrap { position: relative; width: 168px; height: 168px; }
.fill-ring-svg { width: 168px; height: 168px; display: block; }
.fill-ring-seg { fill: none; stroke-width: 12; transition: stroke 300ms ease; }
.fill-ring-seg.filling { animation: ring-pulse 900ms ease-in-out infinite; }
@keyframes ring-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
/* Autofill intro: blurs the page for about 2 seconds. pointer-events stays none so it can never trap the user. */
.autofill-intro { position: fixed; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: rgba(19, 78, 74, 0.25); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); pointer-events: none; animation: intro-fade-in 250ms ease-out; }
.autofill-intro.show { display: flex; }
.autofill-intro-orb { width: 84px; height: 84px; border-radius: 50%; background: conic-gradient(from 0deg, #14B8A6, #0D9488, #EA580C, #14B8A6); animation: intro-spin 1.2s linear infinite, intro-breathe 1.2s ease-in-out infinite; box-shadow: 0 0 40px rgba(20, 184, 166, 0.6); }
.autofill-intro-text { font-size: 22px; font-weight: 800; color: #FFFFFF; text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35); letter-spacing: 0.2px; }
@keyframes intro-spin { to { transform: rotate(360deg); } }
@keyframes intro-breathe { 0%, 100% { transform: scale(0.92); } 50% { transform: scale(1.08); } }
@keyframes intro-fade-in { from { opacity: 0; } to { opacity: 1; } }
.fill-ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.fill-ring-page { font-size: 18px; font-weight: 800; color: var(--color-fg); }
.fill-ring-count { font-size: 12px; color: var(--color-muted-fg); }
.fill-ticker { width: 100%; min-height: 72px; margin: 0; padding: 8px 10px; list-style: none; border-radius: 8px; background: #F8FAFC; font-size: 12px; color: #334155; box-sizing: border-box; }
.fill-ticker li { padding: 2px 0; }
.fill-ticker li:last-child { font-weight: 700; color: #1E293B; }

.todo-text .muted { margin: 1px 0 0; font-size: 11px; font-weight: 400; }

.learned-row { padding: 10px 0; border-top: 1px solid #F1F5F9; }
.learned-row:first-of-type { border-top: 0; }
.memory-summary { display: grid; gap: 8px; margin-bottom: 10px; }
.memory-summary p { margin: 0; font-size: 12px; }
.memory-filters { display: flex; flex-wrap: wrap; gap: 6px; }
.memory-card {
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  background: #F8FAFC;
}
.memory-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.empty-state {
  padding: 16px 12px;
  border: 1px dashed var(--color-border-subtle);
  border-radius: 10px;
  text-align: center;
  background: #F8FAFC;
}
.empty-state strong { display: block; margin-bottom: 4px; color: var(--color-fg); }
.empty-state p { margin: 0; font-size: 12px; }
.learned-label { font-weight: 700; color: var(--color-fg); overflow-wrap: anywhere; }
.learned-value { margin: 4px 0; white-space: pre-wrap; overflow-wrap: anywhere; color: #1E293B; }
.learned-value[draggable="true"] { cursor: grab; }
.learned-meta { margin: 0 0 8px; font-size: 11px; color: var(--color-muted-fg); }
.learned-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.badge {
  display: inline-block;
  margin-left: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #FFEDD5;
  color: #9A3412;
  font-size: 10px;
  font-weight: 700;
}
.tracker-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
.tracker-note { margin: 4px 0; font-size: 12px; color: var(--color-muted-fg); }
.rate-block { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; margin-bottom: 4px; }
.rate-number { font-size: 28px; font-weight: 700; color: var(--color-primary); }
.band-list { list-style: none; margin: 4px 0; padding: 0; font-size: 12px; }
.band-list li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid #F1F5F9; }
.app-list { list-style: none; margin: 4px 0; padding: 0; }
.app-row { display: flex; flex-direction: column; gap: 6px; padding: 8px 0; border-top: 1px solid #F1F5F9; }
.app-row:first-child { border-top: 0; }
.app-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.app-title { min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.app-title p { margin: 2px 0 0; font-size: 12px; font-weight: 400; }
.section-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
.section-head h2 { margin: 0; }
.scroll-hint { margin: 0 0 10px; padding: 8px 10px; font-size: 12px; line-height: 1.4; color: #134E4A; background: #F0FDFA; border: 1px dashed #99F6E4; border-radius: 8px; }
.bulk-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.bulk-bar button { min-height: 36px; padding: 8px 10px; font-size: 12px; }
.contact-card { display: flex; flex-direction: column; gap: 8px; padding: 10px; margin-bottom: 8px; border: 1px solid #CBD5E1; border-radius: 10px; background: #FFFFFF; }
.contact-head { display: flex; align-items: flex-start; gap: 8px; }
.contact-head input { margin-top: 3px; }
.contact-name { flex: 1; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.contact-role { margin: 2px 0 0; font-size: 12px; font-weight: 400; color: #475569; overflow-wrap: anywhere; }
.match-badge { flex-shrink: 0; padding: 2px 8px; font-size: 11px; font-weight: 700; border-radius: 999px; background: #CCFBF1; color: #0F766E; }
.contact-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.contact-actions button { font-size: 12px; }
.count-line { margin: 0 0 8px; font-size: 12px; color: #475569; }
.app-link { color: var(--color-fg); text-decoration: none; }
.app-link:hover { color: var(--color-primary); text-decoration: underline; }
.applied-controls { display: grid; gap: 8px; margin-bottom: 8px; }
.learned-editor textarea {
  flex-basis: 100%;
  width: 100%;
  padding: 6px;
  border: 1px solid var(--color-border-subtle);
  border-radius: 6px;
  font: inherit;
  resize: vertical;
}
`;

export const PANEL_HTML = `
<div id="autofill-intro" class="autofill-intro" aria-hidden="true">
  <div class="autofill-intro-orb"></div>
  <div class="autofill-intro-text">Let daddy help you</div>
</div>
<button class="tab" type="button" aria-expanded="false" title="Show or hide JobMeDaddy"><span id="tab-label">JobMeDaddy</span></button>
<aside class="panel" aria-label="JobMeDaddy">
  <header>
    <div class="header-top">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
            <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"></path>
          </svg>
        </span>
        <h1>JobMeDaddy</h1>
      </div>
      <div class="header-actions">
        <button class="icon" type="button" id="close" aria-label="Hide panel">&times;</button>
      </div>
    </div>
    <div class="subhead">
      <p id="resume-status" class="status" role="status"></p>
      <button class="link" type="button" id="reupload">Resume</button>
    </div>
  </header>

  <nav class="tabs" role="tablist" aria-label="Panel sections">
    <button class="tab-btn" type="button" role="tab" id="tab-btn-match" aria-controls="tab-panel-match" aria-selected="true" data-tab="match">Match</button>
    <button class="tab-btn" type="button" role="tab" id="tab-btn-outreach" aria-controls="tab-panel-outreach" aria-selected="false" data-tab="outreach">Outreach</button>
    <button class="tab-btn" type="button" role="tab" id="tab-btn-apply" aria-controls="tab-panel-apply" aria-selected="false" data-tab="apply">Apply</button>
    <button class="tab-btn" type="button" role="tab" id="tab-btn-recent" aria-controls="tab-panel-recent" aria-selected="false" data-tab="recent">Recent</button>
    <button class="tab-btn" type="button" role="tab" id="tab-btn-memory" aria-controls="tab-panel-memory" aria-selected="false" data-tab="memory">Memory <span id="learned-badge" class="badge" hidden></span></button>
  </nav>

  <div class="body">
    <section id="tab-panel-match" role="tabpanel" aria-labelledby="tab-btn-match">
      <div class="card">
        <p id="status" class="loading" role="status" hidden><span class="spinner" aria-hidden="true"></span><span id="status-text"></span></p>
        <p id="page-type" class="chip-type" hidden></p>
        <div id="job" hidden></div>
        <div id="score" hidden></div>
      </div>

      <div class="card" id="naukri-card" hidden>
        <h2>Naukri filters</h2>
        <div class="filter-row">
          <label>Jobs posted
            <select class="select" id="naukri-job-age">
              <option value="">Any time</option>
              <option value="1">Last 1 day</option>
              <option value="3">Last 3 days</option>
              <option value="7">Last 7 days</option>
              <option value="15">Last 15 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </label>
        </div>
        <div class="filter-row">
          <label>Years of experience
            <select class="select" id="naukri-experience"></select>
          </label>
        </div>
        <p class="muted" style="margin:8px 0 0;font-size:12px;">Picking a value reloads the Naukri results with that filter.</p>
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
              <option value="70">70+</option>
              <option value="80">80+ (Strong)</option>
              <option value="90">90+ (Top)</option>
            </select>
          </label>
          <label>Work mode
            <select class="select" id="filter-mode">
              <option value="all">Any</option>
              <option value="remote">Remote / WFH</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </label>
          <label>Max missing skills
            <select class="select" id="filter-missing">
              <option value="">Any</option>
              <option value="0">0 missing (Exact)</option>
              <option value="1">At most 1</option>
              <option value="2">At most 2</option>
              <option value="3">At most 3</option>
            </select>
          </label>
          <label>Include keywords (comma-separated)
            <input class="select" type="text" id="filter-include" placeholder="e.g. node, react, aws">
          </label>
          <label>Exclude keywords (comma-separated)
            <input class="select" type="text" id="filter-exclude" placeholder="e.g. intern, php, sales">
          </label>
          <label><input type="checkbox" id="filter-salary"> Salary disclosed only</label>
          <label><input type="checkbox" id="filter-applied"> Hide jobs I applied to</label>
          <button class="link" type="button" id="filter-reset">Reset filters</button>
        </div>
        <div id="listings" hidden></div>
      </div>
    </section>

    <section id="tab-panel-outreach" role="tabpanel" aria-labelledby="tab-btn-outreach" hidden>
      <div class="card" id="outreach-card">
        <h2>Custom LinkedIn Search</h2>
        <div class="filter-row" style="margin-top:0;margin-bottom:10px;">
          <label>Role / Keywords
            <input class="select" type="text" id="outreach-keywords" placeholder="e.g. react developer, wordpress">
          </label>
          <label>Work mode
            <select class="select" id="outreach-mode">
              <option value="">Any</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </label>
          <label>Contact filter
            <select class="select" id="outreach-contact-type">
              <option value="email">Hiring + Email</option>
              <option value="whatsapp">Hiring + WhatsApp</option>
              <option value="hiring">Hiring (Any contact)</option>
            </select>
          </label>
        </div>
        <div style="display:grid;gap:8px;">
          <button class="primary" type="button" id="search-linkedin-custom" style="min-height:38px;">Search LinkedIn Posts</button>
          <button class="primary secondary" type="button" id="find-linkedin">Suggest keywords from CV</button>
        </div>
        <p id="market-filter-summary" class="muted" style="margin:8px 0 0;font-size:12px;" hidden></p>
        <div id="linkedin-queries" class="chips" style="margin-top:8px;" hidden></div>
      </div>

      <div class="card" id="page-contacts-card">
        <div class="section-head">
          <h2>Contacts on This Page</h2>
          <button class="small" type="button" id="refresh-contacts">Load &amp; Scan Page</button>
        </div>
        <p class="scroll-hint" id="scroll-hint">
          Scroll the LinkedIn page to load more contacts, then press <strong>Load &amp; Scan Page</strong>.
        </p>
        <div id="bulk-outreach-bar" class="bulk-bar" hidden>
          <button class="primary" type="button" id="bulk-send-email">Bulk Email (0)</button>
          <button class="primary secondary" type="button" id="bulk-send-whatsapp">Bulk WhatsApp (0)</button>
        </div>
        <p id="bulk-outreach-status" class="muted" role="status" hidden></p>
        <div id="page-contacts"></div>
      </div>

      <div class="card" id="outreach-logs-card">
        <h2>Outreach Sent</h2>
        <div id="outreach-logs"></div>
      </div>
    </section>

    <section id="tab-panel-apply" role="tabpanel" aria-labelledby="tab-btn-apply" hidden>
      <div class="card" id="apply-card">
        <h2>This application</h2>
        <div class="apply-ai-row">
          <span id="ai-settings-status" class="muted">AI: Not configured</span>
          <button class="link" type="button" id="configure-ai">Set API key</button>
        </div>
        <div id="fill-ring" class="fill-ring" hidden></div>
        <ul id="fill-ticker" class="fill-ticker" aria-live="polite" hidden></ul>
        <div id="fill-report" hidden></div>
        <div id="tracker" class="tracker" hidden></div>
      </div>

      <div class="card" id="results-card">
        <h2>Your results</h2>
        <div id="results"></div>
      </div>
    </section>

    <section id="tab-panel-recent" role="tabpanel" aria-labelledby="tab-btn-recent" hidden>
      <div class="card" id="recent-card">
        <h2>Recent applications</h2>
        <div id="recent-apps"></div>
      </div>
    </section>

    <section id="tab-panel-memory" role="tabpanel" aria-labelledby="tab-btn-memory" hidden>
      <div class="card" id="applied-jobs-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 style="margin:0;">Applied Jobs</h2>
          <span id="applied-jobs-count" class="badge" hidden>0</span>
        </div>
        <div id="applied-jobs"></div>
      </div>
      <div class="card" id="learned-card">
        <h2>Learned fields</h2>
        <div id="learned"></div>
      </div>
    </section>
  </div>

  <footer class="footer">
    <p id="error" class="error" role="alert" hidden></p>
    <p id="autofill-hint" class="hint muted" hidden>Add your resume first. Autofill needs it.</p>
    <button class="primary" type="button" id="autofill" disabled>Autofill this application</button>
  </footer>
</aside>
`;
