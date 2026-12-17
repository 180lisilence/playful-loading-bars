/* Pure progress maths for the download monitor. No DOM, no chrome.* — unit-testable. */
(function (root) {
  'use strict';

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const UNKNOWN_TOTAL_SCALE = 12 * 1024 * 1024; // bytes: unknown-size downloads approach 92% over ~12 MB

  // Real byte ratio, or null when the server never sent Content-Length.
  function realRatio(task) {
    if (!task) return null;
    const total = Number(task.totalBytes);
    const received = Number(task.bytesReceived);
    if (!(total > 0) || !(received >= 0)) return null;
    return clamp01(received / total);
  }

  // Unknown total: real bytes still drive it, but capped below 100%.
  function pseudoRatio(task) {
    const received = Math.max(0, Number(task && task.bytesReceived) || 0);
    const p = 0.92 * (1 - Math.exp(-received / UNKNOWN_TOTAL_SCALE));
    return (received > 0 && p < 0.01) ? 0.01 : clamp01(Math.min(p, 0.92));
  }

  function targetRatio(task) {
    if (!task) return 0;
    if (task.state === 'complete') return 1;
    const real = realRatio(task);
    return real === null ? pseudoRatio(task) : real;
  }

  // Aggregate several active tasks: sum of bytes / sum of totals when every total is known.
  function aggregateRatio(tasks) {
    const list = (tasks || []).filter(Boolean);
    if (!list.length) return 0;
    if (list.some(t => t.state === 'complete')) return list.every(t => t.state === 'complete') ? 1 : 0.99;
    const known = list.filter(t => realRatio(t) !== null);
    if (!known.length) {
      const bytes = list.reduce((n, t) => n + (Number(t.bytesReceived) || 0), 0);
      const elapsedEstimate = list.reduce((n, t) => Math.max(n, Number(t.bytesReceived) || 0), 0);
      return pseudoRatio({ bytesReceived: bytes || elapsedEstimate });
    }
    const bytes = list.reduce((n, t) => n + (Number(t.bytesReceived) || 0), 0);
    const total = known.reduce((n, t) => n + Number(t.totalBytes), 0);
    if (!(total > 0)) return pseudoRatio({ bytesReceived: bytes });
    return clamp01((bytes / total) * (known.length === list.length ? 1 : 0.96));
  }

  // Monotonic low-pass: never jump back, but follow upward quickly enough to feel live.
  function smooth(displayed, target, dt, tau) {
    const from = clamp01(displayed);
    const to = clamp01(target);
    if (to <= from) return from;
    const t = tau === undefined ? 0.32 : tau;
    const step = dt > 0 ? 1 - Math.exp(-dt / Math.max(t, 1e-3)) : 1;
    const next = clamp01(from + (to - from) * step);
    return (to >= 0.999 && next > 0.996) ? 1 : next;
  }

  // Hold 100% for the ending sequence: returns 0 while unfinished, growing after completion.
  function completionHold(displayed, completeAt, now, minHold) {
    if (displayed < 0.999 || completeAt === null) return 0;
    return Math.max(0, (now - completeAt) / 1000);
  }

  function formatBytes(n) {
    const v = Number(n) || 0;
    if (v < 1024) return v + ' B';
    const units = ['KB', 'MB', 'GB', 'TB'];
    let u = -1, s = v;
    do { s /= 1024; u++; } while (s >= 1024 && u < units.length - 1);
    return (s >= 100 ? s.toFixed(0) : s >= 10 ? s.toFixed(1) : s.toFixed(2)) + ' ' + units[u];
  }

  function formatEta(seconds) {
    if (!(seconds > 0) || !isFinite(seconds)) return '';
    if (seconds < 60) return Math.round(seconds) + ' 秒';
    const m = Math.floor(seconds / 60), s = Math.round(seconds % 60);
    if (m < 60) return m + ' 分 ' + String(s).padStart(2, '0') + ' 秒';
    return Math.floor(m / 60) + ' 时 ' + String(m % 60).padStart(2, '0') + ' 分';
  }

  // Stage state machine for the monitor label: queued / downloading / paused /
  // complete / interrupted / idle. Pure maths, no DOM or chrome.* dependency.
  function stageOf(task) {
    if (!task) return 'idle';
    if (task.state === 'interrupted') return 'interrupted';
    if (task.state === 'complete') return 'complete';
    if (task.paused) return 'paused';
    const received = Number(task.bytesReceived) || 0;
    return received > 0 ? 'downloading' : 'queued';
  }

  const STAGE_LABEL = {
    idle: '等待下载…', queued: '排队中', downloading: '下载中',
    paused: '已暂停', complete: '完成', interrupted: '下载中断'
  };

  const api = { clamp01, realRatio, pseudoRatio, targetRatio, aggregateRatio, smooth, completionHold, formatBytes, formatEta, stageOf, STAGE_LABEL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DownloadProgress = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
