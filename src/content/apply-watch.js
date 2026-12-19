import { isApplyConfirmationText, isGenericApplyButtonText } from '../core/apply-detect.js';
import { isNaukriHost } from '../core/naukri.js';

/**
 * Watches non-Naukri job pages (Greenhouse, Lever, Indeed, generic) to auto-save
 * applications when the user submits a form or clicks Apply/Submit on their own.
 * Naukri is handled by naukri-watch.js (which also handles drawer collision & incomplete-info errors).
 */
export function startApplyWatch(panel) {
  if (!panel || isNaukriHost(location.hostname) || window.top !== window) return;

  let savedHref = '';
  let sawIntentAt = 0;
  let timer = null;

  function trySave() {
    if (savedHref === location.href) return;
    savedHref = location.href;
    panel.recordCurrentApplied().catch(() => {});
  }

  document.addEventListener(
    'submit',
    (event) => {
      if (!event.isTrusted) return;
      const form = event.target instanceof HTMLFormElement ? event.target : null;
      if (!form || form.closest('jobmedaddy-panel')) return;
      if (typeof form.checkValidity === 'function' && !form.checkValidity()) return;
      sawIntentAt = Date.now();
      trySave();
    },
    true,
  );

  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted) return;
      const target = event.target instanceof Element
        ? event.target.closest('button, a, input[type="submit"], [role="button"]')
        : null;
      if (!target || target.closest('jobmedaddy-panel')) return;
      const label = (target.value || target.innerText || target.textContent || '').trim();
      if (!isGenericApplyButtonText(label)) return;
      sawIntentAt = Date.now();
      // External links or submit buttons trigger immediate save if no invalid form blocks them.
      const form = target.closest('form');
      if (form && typeof form.checkValidity === 'function' && !form.checkValidity()) return;
      trySave();
    },
    true,
  );

  const observer = new MutationObserver(() => {
    if (timer || savedHref === location.href) return;
    if (Date.now() - sawIntentAt > 10 * 60 * 1000) return;
    timer = setTimeout(() => {
      timer = null;
      const text = document.body?.innerText || '';
      if (isApplyConfirmationText(text)) trySave();
    }, 250);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
