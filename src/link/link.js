const $ = (id) => document.getElementById(id);

async function send(message) {
  const res = await chrome.runtime.sendMessage(message);
  if (!res) throw new Error('No response from extension background.');
  if (res.error) throw new Error(res.error);
  return res;
}

function showError(msg) {
  $('error').textContent = msg || '';
  $('error').hidden = !msg;
}

function showStatus(msg) {
  $('status').textContent = msg || '';
  $('status').hidden = !msg;
}

function render(sync) {
  const linked = Boolean(sync?.linked);
  $('linked-view').hidden = !linked;
  $('link-form').hidden = linked;
  if (linked) {
    $('linked-email').textContent = sync.userEmail || 'Linked user';
    $('linked-state').textContent = sync.offline
      ? 'Offline, will sync'
      : sync.lastSyncedAt
        ? `Last synced ${new Date(sync.lastSyncedAt).toLocaleTimeString()}`
        : 'Ready to sync';
  }
}

async function linkAndSync(webBaseUrl, code) {
  showError('');
  showStatus('Linking extension...');
  await send({ type: 'LINK_EXTENSION', webBaseUrl, code });
  showStatus('Syncing data...');
  const { sync } = await send({ type: 'SYNC_NOW' });
  render(sync);
  showStatus('Linked and synced.');
}

async function init() {
  const { sync } = await send({ type: 'GET_SYNC_STATE' });
  render(sync);

  const params = new URLSearchParams(window.location.search);
  const codeParam = params.get('code');
  const originParam = params.get('origin');
  if (originParam) $('web-url').value = originParam;
  if (codeParam) {
    $('link-code').value = codeParam;
    if (!sync?.linked) {
      await linkAndSync($('web-url').value, codeParam).catch((err) => showError(err.message));
    }
  }
}

$('link-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await linkAndSync($('web-url').value, $('link-code').value);
  } catch (err) {
    showStatus('');
    showError(err.message);
  }
});

$('sync-btn').addEventListener('click', async () => {
  showError('');
  showStatus('Syncing...');
  try {
    const { sync } = await send({ type: 'SYNC_NOW' });
    render(sync);
    showStatus('Sync complete.');
  } catch (err) {
    showError(err.message);
  }
});

$('signout-device-btn').addEventListener('click', async () => {
  const { sync } = await send({ type: 'SIGN_OUT', everywhere: false });
  render(sync);
  showStatus('Signed out on this device.');
});

$('signout-all-btn').addEventListener('click', async () => {
  const { sync } = await send({ type: 'SIGN_OUT', everywhere: true });
  render(sync);
  showStatus('Signed out everywhere.');
});

init().catch((err) => showError(err.message));
