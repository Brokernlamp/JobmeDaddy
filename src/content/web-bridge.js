// Runs on the companion web app origin only. Automatically links and syncs the extension
// when the user signs in on the web dashboard, without any manual code copying.
if (!globalThis.__jobMeDaddyWebBridge) {
  globalThis.__jobMeDaddyWebBridge = true;

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    if (event.data?.type !== 'JOBMEDADDY_AUTO_LINK' || !event.data?.code) return;

    try {
      const stateRes = await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATE' });
      if (stateRes?.sync?.linked) {
        await chrome.runtime.sendMessage({ type: 'SYNC_NOW' });
        return;
      }
      await chrome.runtime.sendMessage({
        type: 'LINK_EXTENSION',
        webBaseUrl: event.data.origin || window.location.origin,
        code: event.data.code,
      });
      await chrome.runtime.sendMessage({ type: 'SYNC_NOW' });
    } catch {
      // Ignore if extension context was reloaded.
    }
  });
}
