/* Popup: one themed mini bar per active download, real bytes only. */
'use strict';

(() => {
  const DP = window.DownloadProgress;
  const TP = window.ThemedProgress;
  const THEMES = ['space', 'forest', 'cats', 'ocean', 'desert'];
  const MAX_ROWS = 4;
  const DEFAULT_SETTINGS = { theme: 'auto', sound: true };
  const DEMO = new URLSearchParams(location.search).get('demo') === '1';
  const rows = new Map(); // download id -> { task, node, instance, displayed, theme }

  const el = {
    list: document.getElementById('list'),
    empty: document.getElementById('empty'),
    template: document.getElementById('row'),
    open: document.getElementById('open'),
    settings: document.getElementById('settings'),
    chips: Array.from(document.querySelectorAll('.chips button'))
  };

  let settings = { ...DEFAULT_SETTINGS };
  let lastFrame = performance.now();

  function themeFor(id, nth) {
    if (settings.theme && THEMES.includes(settings.theme)) return settings.theme;
    const n = Number(id);
    return THEMES[Number.isFinite(n) ? Math.abs(n) % THEMES.length : nth % THEMES.length];
  }

  function buildRow(task, nth) {
    const node = el.template.content.firstElementChild.cloneNode(true);
    const canvas = node.querySelector('canvas');
    const entry = { task, node, displayed: 0, instance: null };
    const theme = themeFor(task.id, nth);
    node.querySelector('.name').textContent = task.filename || '下载中';
    node.querySelector('.mini').dataset.downloadId = String(task.id);
    node.addEventListener('click', () => openMonitor(task.id));
    el.list.appendChild(node);
    // Mount only after the node is in the DOM so the canvas has a layout size.
    entry.instance = TP.mount(canvas, theme, {
      progress: () => entry.displayed,
      paused: () => !!(task.paused || task.state === 'interrupted')
    });
    return entry;
  }

  function render(list) {
    const active = list.slice(0, MAX_ROWS);
    el.empty.hidden = active.length > 0;
    const seen = new Set();
    active.forEach((task, i) => {
      const key = task.id;
      let entry = rows.get(key);
      if (!entry) { entry = buildRow(task, i); rows.set(key, entry); }
      entry.task = task;
      seen.add(key);
    });
    for (const [id, entry] of rows) {
      if (!seen.has(id)) {
        try { entry.instance.destroy(); } catch (err) {}
        entry.node.remove();
        rows.delete(id);
      }
    }
    updateMeta();
  }

  function updateMeta() {
    for (const entry of rows.values()) {
      const task = entry.task;
      const total = Number(task.totalBytes) || 0;
      const pct = Math.round(entry.displayed * 100) + '%';
      entry.node.querySelector('.pct').textContent = task.state === 'complete' ? '完成' : pct;
      entry.node.querySelector('.bytes').textContent = DP.formatBytes(task.bytesReceived || 0) +
        (total ? ' / ' + DP.formatBytes(total) : ' / 未知大小');
      entry.node.querySelector('.speed').textContent = task.state === 'complete' ? '' : '下载中';
    }
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    for (const entry of rows.values()) {
      const target = DP.targetRatio(entry.task);
      entry.displayed = DP.smooth(entry.displayed, target, dt);
    }
    updateMeta();
    requestAnimationFrame(tick);
  }

  async function refresh() {
    if (!chrome.downloads) return;
    const active = await chrome.downloads.search({ state: 'in_progress' });
    active.sort((a, b) => String(b.startTime).localeCompare(String(a.startTime)));
    render(active);
  }

  function demoRows() {
    const now = new Date().toISOString();
    return [
      { id: 31, filename: 'space-station-assets.zip', bytesReceived: 6.2e6, totalBytes: 31e6, state: 'in_progress', startTime: now },
      { id: 41, filename: 'forest-4k.mp4', bytesReceived: 38e6, totalBytes: 84e6, state: 'in_progress', startTime: now },
      { id: 52, filename: 'cat-pack.tar.gz', bytesReceived: 9.1e6, totalBytes: 12e6, state: 'in_progress', startTime: now }
    ];
  }

  function openMonitor(downloadId) {
    chrome.runtime.sendMessage({ type: 'open-monitor' }, () => {
      if (chrome.runtime.lastError) { window.close(); return; }
      if (downloadId !== undefined) {
        chrome.runtime.sendMessage({ type: 'select-download', id: downloadId }, () => { void chrome.runtime.lastError; });
      }
      window.close();
    });
  }

  el.open.addEventListener('click', () => openMonitor());
  el.settings.addEventListener('click', () => chrome.runtime.openOptionsPage());
  el.chips.forEach(btn => btn.addEventListener('click', async () => {
    settings.theme = btn.dataset.theme;
    await chrome.storage.local.set({ theme: settings.theme });
    el.chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === settings.theme)));
    for (const [id, entry] of rows) {
      const task = entry.task;
      try { entry.instance.destroy(); } catch (err) {}
      const theme = themeFor(task.id, 0);
      entry.instance = TP.mount(entry.node.querySelector('canvas'), theme, {
        progress: () => entry.displayed,
        paused: () => !!(task.paused || task.state === 'interrupted')
      });
    }
  }));

  async function init() {
    const got = await chrome.storage.local.get(DEFAULT_SETTINGS);
    settings = { ...DEFAULT_SETTINGS, ...got };
    el.chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === settings.theme)));
    if (DEMO) {
      render(demoRows());
      requestAnimationFrame(tick);
      return;
    }
    await refresh();
    if (chrome.downloads) {
      chrome.downloads.onCreated.addListener(refresh);
      chrome.downloads.onChanged.addListener(refresh);
      chrome.downloads.onErased.addListener(refresh);
    }
    requestAnimationFrame(tick);
  }

  init();
})();
