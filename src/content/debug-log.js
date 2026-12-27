/**
 * Writes one autofill step to the console and to the Live Inspector. Frames post to the top page, where the inspector listens.
 */
export function jmdLog(step, detail = '') {
  const msg = detail ? `[JMD] ${step}: ${detail}` : `[JMD] ${step}`;
  try {
    console.debug(msg);
    (window.top || window).postMessage({ source: 'jmd-debug', msg }, '*');
  } catch {}
}
