/* Service worker: badge, defaults, and the auto-managed monitor window. */
'use strict';

const DEFAULTS = {
  theme: 'auto',
  sound: true,
  autoOpen: true,
  minDisplay: 3,
  closeWhenDone: true,
  aggregate: false
};

async function getSettings() {
  const got = await chrome.storage.local.get(DEFAULTS);
  return { ...DEFAULTS, ...got };
}

async function setBadge() {
  const list = await chrome.downloads.search({ state: 'in_progress' });
  const n = list.length;
  await chrome.action.setBadgeBackgroundColor({ color: '#4c6b63' });
  await chrome.action.setBadgeText({ text: n ? String(n) : '' });
  await chrome.action.setTitle({ title: n ? `像素下载进度条 · ${n} 个下载中` : '像素下载进度条' });
}

async function monitorWindowId() {
  const { monitorWindowId } = await chrome.storage.session.get('monitorWindowId');
  if (!monitorWindowId) return null;
  try {
    await chrome.windows.get(monitorWindowId);
    return monitorWindowId;
  } catch (err) {
    await chrome.storage.session.remove('monitorWindowId');
    return null;
  }
}

async function openMonitor() {
  const existing = await monitorWindowId();
  if (existing) return existing;
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('monitor/monitor.html'),
    type: 'popup',
    width: 560,
    height: 236,
    focused: false
  });
  await chrome.storage.session.set({ monitorWindowId: win.id });
  return win.id;
}

async function closeMonitor() {
  const id = await monitorWindowId();
  if (id) await chrome.windows.remove(id);
  await chrome.storage.session.remove('monitorWindowId');
}

chrome.runtime.onInstalled.addListener(async () => {
  const got = await chrome.storage.local.get(DEFAULTS);
  const missing = {};
  for (const [k, v] of Object.entries(DEFAULTS)) if (!(k in got)) missing[k] = v;
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
  setBadge();
});

chrome.runtime.onStartup.addListener(setBadge);

chrome.windows.onRemoved.addListener(async (windowId) => {
  const { monitorWindowId } = await chrome.storage.session.get('monitorWindowId');
  if (windowId === monitorWindowId) await chrome.storage.session.remove('monitorWindowId');
});

chrome.downloads.onCreated.addListener(async () => {
  const settings = await getSettings();
  if (settings.autoOpen) openMonitor().catch(() => {});
  setBadge();
});

chrome.downloads.onChanged.addListener(() => { setBadge(); });
chrome.downloads.onErased.addListener(() => { setBadge(); });

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-monitor') return;
  if (await monitorWindowId()) await closeMonitor();
  else await openMonitor();
});

// Opening the monitor from the popup or options page.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'open-monitor') return;
  openMonitor().then(id => sendResponse({ ok: true, id })).catch(err => sendResponse({ ok: false, error: String(err) }));
  return true;
});
