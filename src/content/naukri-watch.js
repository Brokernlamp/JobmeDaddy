import {
  isNaukriAppliedSuccess,
  isNaukriApplyButtonText,
  isNaukriApplyError,
  isNaukriDrawerCandidate,
  isNaukriExternalApplyText,
  isNaukriHost,
  shouldCollapseForDrawer,
} from '../core/naukri.js';

const DRAWER_SELECTOR = '[class*="chat" i], [id*="chat" i], [class*="drawer" i], [class*="apply" i]';
const APPLY_CLICK_WINDOW_MS = 10 * 60 * 1000;

function findVisibleNaukriDrawer(doc, win) {
  for (const el of doc.querySelectorAll(DRAWER_SELECTOR)) {
    if (el.closest('jobmedaddy-panel')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 250 || rect.height < 250) continue;
    const isRightDocked = rect.right >= win.innerWidth - 48 && rect.left >= win.innerWidth * 0.35;
    const hasInteractiveControl = Boolean(
      el.querySelector('input, textarea, [contenteditable]:not([contenteditable="false"]), button, [role="radio"]'),
    );
    if (
      isNaukriDrawerCandidate({
        className: typeof el.className === 'string' ? el.className : '',
        id: el.id || '',
        hasInteractiveControl,
        isRightDocked,
      })
    ) {
      return el;
    }
  }
  return null;
}

function findApplyOutcome(doc) {
  const candidates = doc.querySelectorAll(
    '[class*="apply" i], [class*="status" i], [class*="toast" i], [class*="alert" i], [class*="msg" i], [role="alert"], button, span[class*="applied" i]',
  );
  for (const el of candidates) {
    if (el.closest('jobmedaddy-panel')) continue;
    if (el.getClientRects().length === 0) continue;
    const text = (el.innerText || el.textContent || '').trim();
    if (!text || text.length > 260) continue;
    if (isNaukriApplyError(text)) return 'error';
    if (isNaukriAppliedSuccess(text)) return 'success';
  }
  return null;
}

/**
 * Watches Naukri job pages to:
 * 1. Collapse our right-side panel when Naukri's apply drawer opens during an apply flow.
 * 2. Automatically save the job + match score when a Naukri application succeeds.
 */
export function startNaukriWatch(panel) {
  if (!panel || !isNaukriHost(location.hostname) || window.top !== window) return;

  let lastApplyClickAt = 0;
  let autoSavedHref = '';
  let timer = null;
  let drawerWasVisible = false;

  function inspect() {
    const drawer = findVisibleNaukriDrawer(document, window);
    const applyFlowStarted = Date.now() - lastApplyClickAt < APPLY_CLICK_WINDOW_MS;
    if (
      shouldCollapseForDrawer({
        drawerVisible: drawer !== null,
        drawerWasVisible,
        applyFlowActive: applyFlowStarted,
      }) &&
      panel.isOpen()
    ) {
      panel.close();
    }
    drawerWasVisible = drawer !== null;

    const activeApplyFlow = drawer !== null || applyFlowStarted;
    if (!activeApplyFlow || autoSavedHref === location.href) return;

    const outcome = findApplyOutcome(document);
    if (outcome === 'error') return;
    if (outcome === 'success') {
      autoSavedHref = location.href;
      panel.recordCurrentApplied().catch(() => {});
    }
  }

  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted) return;
      const target = event.target instanceof Element ? event.target.closest('button, a, [role="button"], input[type="submit"]') : null;
      if (!target || target.closest('jobmedaddy-panel')) return;
      const label = (target.value || target.innerText || target.textContent || '').trim();
      const inDrawer = Boolean(findVisibleNaukriDrawer(document, window));
      const isDrawerSubmit = inDrawer && /^(submit|save|send|apply|done|finish)$/i.test(label);
      if (!isNaukriApplyButtonText(label) && !isDrawerSubmit) return;

      lastApplyClickAt = Date.now();
      if (isNaukriExternalApplyText(label) && autoSavedHref !== location.href) {
        autoSavedHref = location.href;
        panel.recordCurrentApplied().catch(() => {});
        return;
      }
      // Poll briefly after 1-click apply or Q&A submit so instant status transitions are always captured.
      for (const delay of [400, 1200, 2500]) {
        setTimeout(() => inspect(), delay);
      }
    },
    true,
  );

  const observer = new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      inspect();
    }, 150);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}
