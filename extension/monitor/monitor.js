/* Monitor window: maps real chrome.downloads byte progress onto the themed canvas. */
'use strict';

(() => {
  const DP = window.DownloadProgress;
  const TP = window.ThemedProgress;
  const TA = window.ThemedAudio;

  const params = new URLSearchParams(location.search);
  const hasDownloads = typeof chrome !== 'undefined' && !!chrome.downloads;
  const DEMO = params.get('demo') === '1' || !hasDownloads;
  const FIXED = params.has('progress') ? DP.clamp01(Number(params.get('progress'))) : null;
  const FORCED_THEME = params.get('theme');
  const DEMO_UNKNOWN_TOTAL = params.get('total') === 'unknown';
  const DEMO_TOTAL = Number(params.get('size')) || 38 * 1024 * 1024;
  const THEMES = ['space', 'forest', 'cats', 'ocean', 'desert'];
  const DEFAULT_SETTINGS = { theme: 'auto', sound: true, autoOpen: true, minDisplay: 3, closeWhenDone: true, aggregate: false };
  const ENDING_GRACE = 2.2; // seconds of ending animation before the window closes
  const POLL_MS = 300;

  const el = {
    filename: document.getElementById('filename'),
    stageLabel: document.getElementById('stageLabel'),
    percent: document.getElementById('percent'),
    bytes: document.getElementById('bytes'),
    speed: document.getElementById('speed'),
    eta: document.getElementById('eta'),
    canvas: document.getElementById('stage'),
    close: document.getElementById('close'),
    chips: Array.from(document.querySelectorAll('.themes button'))
  };

  let settings = { ...DEFAULT_SETTINGS };
  let instance = null;
  let currentTheme = '';
  let current = null;          // the download item being shown
  let displayed = 0;
  let completeAt = null;
  let finished = false;
  let lastFrame = performance.now();
  const speedSamples = new Map(); // id -> { bytes, at, bps }

  const themeFor = (id) => {
    if (FORCED_THEME && THEMES.includes(FORCED_THEME)) return FORCED_THEME;
    if (settings.theme && THEMES.includes(settings.theme)) return settings.theme;
    const n = Number(id);
    return THEMES[Number.isFinite(n) ? Math.abs(n) % THEMES.length : 0];
  };

  function mountTheme(theme) {
    if (instance) { try { instance.destroy(); } catch (err) {} instance = null; }
    currentTheme = theme;
    document.body.className = 'theme-' + theme;
    instance = TP.mount(el.canvas, theme, {
      progress: () => displayed,
      paused: () => !!(current && (current.paused || current.state === 'interrupted'))
    });
    el.chips.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.theme === theme)));
    if (TA && settings.sound === false) TA.setMuted(true);
    else if (TA && settings.sound !== false) TA.setMuted(false);
  }

  function switchTo(task) {
    const id = task && task.id;
    if (current && current.id === id) { current = task; return; }
    current = task || null;
    displayed = 0;
    completeAt = null;
    finished = false;
    el.canvas.dataset.downloadId = String(id ?? '');
    if (!task) { document.body.dataset.state = 'idle'; return; }
    document.body.dataset.state = task.state === 'interrupted' ? 'error' : task.state === 'complete' ? 'complete' : 'live';
    const theme = themeFor(id);
    if (theme !== currentTheme) mountTheme(theme);
  }

  function speedOf(task, now) {
    if (!task) return 0;
    const id = String(task.id);
    const bytes = Number(task.bytesReceived) || 0;
    const prev = speedSamples.get(id);
    if (!prev) { speedSamples.set(id, { bytes, at: now, bps: 0 }); return 0; }
    const span = (now - prev.at) / 1000;
    if (bytes > prev.bytes && span >= 0.25) {
      speedSamples.set(id, { bytes, at: now, bps: (bytes - prev.bytes) / span });
    } else if (span > 3 || bytes < prev.bytes) {
      // Between byte updates keep the last positive rate instead of dropping to zero.
      speedSamples.set(id, { bytes, at: now, bps: bytes < prev.bytes ? 0 : prev.bps });
    }
    return speedSamples.get(id).bps || 0;
  }

  function totalOf(task) {
    const total = Number(task && task.totalBytes) || 0;
    return total > 0 ? total : null;
  }

  const baseName = (p) => {
    const parts = String(p || '').split(/[\\/]/);
    return parts[parts.length - 1] || '下载中';
  };

  function updateText(now) {
    const task = current;
    const bytes = Number(task && task.bytesReceived) || 0;
    const total = totalOf(task);
    const pct = FIXED !== null ? FIXED : displayed;
    el.filename.textContent = task ? baseName(task.filename) : '等待下载…';
    el.stageLabel.textContent = DP.STAGE_LABEL[DP.stageOf(task)] || '下载中';
    el.filename.title = (task && (task.finalUrl || task.url)) || '';
    el.percent.textContent = Math.round(pct * 100) + '%';
    el.bytes.textContent = DP.formatBytes(bytes) + (total ? ' / ' + DP.formatBytes(total) : ' / 未知大小');
    const bps = speedOf(task, now);
    el.speed.textContent = bps > 0 ? DP.formatBytes(bps) + '/s' : '—';
    let eta = '';
    if (task && task.estimatedEndTime) {
      const remain = (new Date(task.estimatedEndTime).getTime() - Date.now()) / 1000;
      eta = DP.formatEta(remain);
    } else if (bps > 0 && total) {
      eta = DP.formatEta((total - bytes) / bps);
    }
    el.eta.textContent = eta || (task && task.state === 'complete' ? '完成' : '—');

    if (task && task.state === 'interrupted') {
      document.body.dataset.state = 'error';
      el.filename.textContent = '下载中断 · ' + (task.error || '未知原因');
    } else if (task && task.state === 'complete') {
      document.body.dataset.state = 'complete';
    } else if (task) {
      document.body.dataset.state = 'live';
    }
    document.title = el.percent.textContent + ' · ' + (task ? (task.filename || '下载') : '像素下载进度条');
  }

  function computeTarget() {
    if (FIXED !== null) return FIXED;
    if (settings.aggregate && hasDownloads && !DEMO) {
      const list = Array.from(activeTasks.values());
      if (list.length > 1) return DP.aggregateRatio(list);
    }
    if (!current) return 0;
    if (current.state === 'interrupted') return displayed;
    return DP.targetRatio(current);
  }

  function finish() {
    if (finished) return;
    finished = true;
    if (!settings.closeWhenDone) return;
    if (typeof chrome !== 'undefined' && chrome.windows && chrome.windows.getCurrent) {
      chrome.windows.getCurrent(win => {
        if (win && win.type === 'popup') chrome.windows.remove(win.id);
        else document.body.dataset.state = 'complete';
      });
    }
  }

  // ---- real downloads ---------------------------------------------------
  const activeTasks = new Map();
  let pollTimer = 0;
  let pollBusy = false;

  function schedulePoll() {
    if (DEMO || pollBusy) return;
    pollBusy = true;
    setTimeout(async () => {
      pollBusy = false;
      await poll();
    }, POLL_MS);
  }

  async function poll() {
    if (DEMO) return;
    try {
      const active = await chrome.downloads.search({ state: 'in_progress' });
      activeTasks.clear();
      active.forEach(t => activeTasks.set(t.id, t));
      // 清理已结束/已擦除下载的速率样本，避免样本 Map 只增不删
      const activeIds = new Set(active.map(t => String(t.id)));
      for (const id of speedSamples.keys()) if (!activeIds.has(id)) speedSamples.delete(id);
      active.sort((a, b) => String(b.startTime).localeCompare(String(a.startTime)));

      let primary = active[0] || null;
      if (!primary) {
        const id = current ? current.id : (activeTasks.size ? [...activeTasks.keys()][0] : null);
        if (id !== null && id !== undefined) {
          const found = await chrome.downloads.search({ id });
          primary = found[0] || null;
        }
      }
      if (!primary) { if (current) switchTo(null); return; }
      switchTo(primary);
    } catch (err) {
      document.body.dataset.state = 'error';
    }
  }

  function wireDownloads() {
    if (DEMO) return;
    chrome.downloads.onCreated.addListener(schedulePoll);
    chrome.downloads.onChanged.addListener(schedulePoll);
    chrome.downloads.onErased.addListener(schedulePoll);
    poll();
    setInterval(poll, 1200);
  }

  // ---- demo mode (screenshots, manual checks) ---------------------------
  let demoTask = null;
  function initDemo() {
    demoTask = {
      id: 7,
      filename: DEMO_UNKNOWN_TOTAL ? 'archive-without-length.tar' : 'mountain-railway-4k.zip',
      bytesReceived: 0,
      totalBytes: DEMO_UNKNOWN_TOTAL ? 0 : DEMO_TOTAL,
      state: 'in_progress',
      paused: false,
      startTime: new Date().toISOString()
    };
    if (DEMO_UNKNOWN_TOTAL) demoTask.totalBytes = 0;
    switchTo(demoTask);
  }

  function advanceDemo(dt) {
    if (!demoTask || finished) return;
    const rate = 1.35 * 1024 * 1024; // ~1.35 MB/s
    demoTask.bytesReceived = Math.min(demoTask.totalBytes || Infinity, demoTask.bytesReceived + rate * dt);
    if (demoTask.totalBytes && demoTask.bytesReceived >= demoTask.totalBytes) {
      demoTask.state = 'complete';
    }
    current = demoTask;
  }

  // ---- main loop --------------------------------------------------------
  function step(now) {
    const dt = Math.min(0.2, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    if (DEMO) advanceDemo(dt);
    const target = computeTarget();
    if (FIXED === null) displayed = DP.smooth(displayed, target, dt);
    else displayed = FIXED;

    updateText(now);

    if (displayed >= 0.999 && current && current.state === 'complete' && completeAt === null) completeAt = now;
    if (completeAt !== null) {
      const held = DP.completionHold(1, completeAt, now);
      document.body.dataset.state = 'complete';
      if (held >= Math.max(0, Number(settings.minDisplay) || 0) + ENDING_GRACE) finish();
    }
  }

  function frame(now) {
    step(now);
    requestAnimationFrame(frame);
  }

  // ---- wiring ------------------------------------------------------------
  el.chips.forEach(btn => {
    btn.addEventListener('click', async () => {
      settings.theme = btn.dataset.theme;
      if (hasDownloads) await chrome.storage.local.set({ theme: settings.theme });
      mountTheme(settings.theme);
    });
  });

  el.close.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.windows && chrome.windows.getCurrent) {
      chrome.windows.getCurrent(win => {
        if (win && win.type === 'popup') chrome.windows.remove(win.id);
        else window.close();
      });
    } else window.close();
  });

  if (hasDownloads && chrome.storage) {
    chrome.storage.local.get(DEFAULT_SETTINGS).then(got => {
      settings = { ...DEFAULT_SETTINGS, ...got };
      const theme = themeFor(current ? current.id : 0);
      if (theme !== currentTheme) mountTheme(theme);
      if (TA) TA.setMuted(settings.sound === false);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const [k, v] of Object.entries(changes)) settings[k] = v.newValue;
      if (TA) TA.setMuted(settings.sound === false);
    });
    if (chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((message) => {
        if (message && message.type === 'select-download') poll();
      });
    }
  }

  if (DEMO) initDemo();
  else mountTheme(themeFor(0));
  wireDownloads();
  requestAnimationFrame(frame);
  // Occluded windows can be throttled to 1 fps; keep the byte clock honest.
  setInterval(() => step(performance.now()), 220);
})();
