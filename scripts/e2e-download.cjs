#!/usr/bin/env node
/* End-to-end check: load the unpacked extension in headless Edge, start a real
   throttled download, and confirm the canvas follows real bytesReceived. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = path.resolve(__dirname, '..');
const EXT = path.join(ROOT, 'extension');
const PORT = 9334;
const SERVER = 'http://127.0.0.1:8099';

function get(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve(body));
    });
    req.on('error', reject);
    req.end();
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map();
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression, awaitPromise = true) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ': ' + (r.exceptionDetails.exception || {}).description);
    return r.result.value;
  }
}

async function main() {
  // 1. throttled server
  const py = spawn('python', [path.join(ROOT, 'scripts', 'slow-server.py')], { stdio: 'ignore', windowsHide: true });
  let serverUp = false;
  for (let i = 0; i < 20 && !serverUp; i++) {
    try { await get(SERVER + '/'); serverUp = true; } catch (err) { await sleep(300); }
  }
  if (!serverUp) throw new Error('slow server did not start');

  // 2. browser with the unpacked extension
  const profile = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'edge-e2e-'));
  const browser = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`,
    `--load-extension=${EXT}`, `--disable-extensions-except=${EXT}`,
    '--window-size=560,236'
  ], { stdio: 'ignore', windowsHide: true });

  const report = { samples: [], errors: [] };
  try {
    let version = null;
    for (let i = 0; i < 40 && !version; i++) {
      try { version = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/version`)); }
      catch (err) { await sleep(300); }
    }
    if (!version) throw new Error('devtools endpoint did not start');

    let extId = null;
    for (let i = 0; i < 40 && !extId; i++) {
      try {
        const list = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
        const sw = list.find(t => (t.url || '').startsWith('chrome-extension://'));
        if (sw) extId = sw.url.split('/')[2];
      } catch (err) {}
      if (!extId) await sleep(300);
    }
    if (!extId) throw new Error('extension did not load (service worker target missing)');
    report.extensionId = extId;

    // 3. real download started from our service worker; the background auto-opens the monitor
    // Headless Edge ships several built-in extensions, so identify ours by manifest name.
    const targets = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
    let swTarget = null, swCdp = null, swWs = null;
    for (const t of targets.filter(x => x.type === 'service_worker' && (x.url || '').startsWith('chrome-extension://'))) {
      let ws = null, cdp = null;
      try {
        ws = new WebSocket(t.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          ws.addEventListener('open', resolve, { once: true });
          ws.addEventListener('error', reject, { once: true });
        });
        cdp = new Cdp(ws);
        await cdp.send('Runtime.enable');
        const name = await cdp.eval(`(chrome.runtime.getManifest && chrome.runtime.getManifest().name) || ''`);
        if (name === '像素下载进度条') { swTarget = t; swCdp = cdp; swWs = ws; break; }
      } catch (err) {}
      try { ws.close(); } catch (err) {}
    }
    if (!swTarget) throw new Error('service worker of 像素下载进度条 not found');
    const extPerms = await swCdp.eval(`JSON.stringify(chrome.runtime.getManifest().permissions || [])`);
    report.extensionPermissions = extPerms;
    await sleep(200);

    const id = await swCdp.eval(`chrome.downloads.download({url:'${SERVER}/big.bin', filename:'e2e-big.bin'})`);
    if (typeof id !== 'number') throw new Error('download did not start: ' + JSON.stringify(id));
    report.downloadId = id;

    // The monitor window is created by the background; wait for its target.
    let monTarget = null;
    for (let i = 0; i < 40 && !monTarget; i++) {
      const targets = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
      monTarget = targets.find(t => /monitor\/monitor\.html/.test(t.url || ''));
      if (!monTarget) await sleep(300);
    }
    if (!monTarget) throw new Error('monitor window did not open');
    report.monitorUrl = monTarget.url;
    const monWs = new WebSocket(monTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      monWs.addEventListener('open', resolve, { once: true });
      monWs.addEventListener('error', reject, { once: true });
    });
    const cdp = new Cdp(monWs);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 560, height: 236, deviceScaleFactor: 2, mobile: false });
    await sleep(600);

    let shotTaken = false;
    let last = null;
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const state = await cdp.eval(`(async () => {
        const [d] = await chrome.downloads.search({id: ${id}});
        const c = document.querySelector('canvas#stage');
        return { bytes: d.bytesReceived, total: d.totalBytes, state: d.state,
                 progress: Number(c.dataset.progress), phase: c.dataset.phase };
      })()`);
      const ratio = state.total > 0 ? state.bytes / state.total : null;
      const sample = { t: new Date().toISOString().slice(17, 23), bytes: state.bytes, total: state.total, ratio, progress: state.progress, state: state.state };
      if (!last || sample.bytes !== last.bytes) { report.samples.push(sample); last = sample; }
      if (!shotTaken && state.bytes > 6 * 1024 * 1024) {
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        fs.mkdirSync(path.join(ROOT, 'dist', 'shots'), { recursive: true });
        const file = path.join(ROOT, 'dist', 'shots', 'e2e-real-download.png');
        fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
        report.screenshot = file;
        shotTaken = true;
      }
      if (state.state === 'complete' && state.progress >= 100) break;
      await sleep(700);
    }
    const final = await cdp.eval(`(async () => {
      const [d] = await chrome.downloads.search({id: ${id}});
      const c = document.querySelector('canvas#stage');
      return { bytes: d.bytesReceived, total: d.totalBytes, state: d.state, progress: Number(c.dataset.progress), phase: c.dataset.phase };
    })()`);
    report.final = final;
    report.contentLengthMode = final.total ? 'totalBytes known, real ratio' : 'totalBytes missing';

    // 4. the monitor window closes itself once the ending has played (minDisplay 3 + 2.2 grace)
    await sleep(6800);
    let monitorAlive = true;
    try {
      const listNow = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
      monitorAlive = listNow.some(t => /monitor\/monitor\.html/.test(t.url || ''));
    } catch (err) {}
    report.monitorClosedAfterEnding = !monitorAlive;

    // 5. chunked download without Content-Length → pseudo curve capped at 92%
    const id2 = await swCdp.eval(`chrome.downloads.download({url:'${SERVER}/stream.bin', filename:'e2e-stream.bin'})`);
    let mon2 = null;
    for (let i = 0; i < 30 && !mon2; i++) {
      const targets = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
      mon2 = targets.find(t => /monitor\/monitor\.html/.test(t.url || ''));
      if (!mon2) await sleep(300);
    }
    if (!mon2) throw new Error('monitor did not reopen for the chunked download');
    const ws2 = new WebSocket(mon2.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws2.addEventListener('open', resolve, { once: true });
      ws2.addEventListener('error', reject, { once: true });
    });
    const cdp2 = new Cdp(ws2);
    await cdp2.send('Runtime.enable');
    await sleep(2200);
    const chunked = await cdp2.eval(`(async () => {
      const [d] = await chrome.downloads.search({id: ${id2}});
      const c = document.querySelector('canvas#stage');
      return { bytes: d.bytesReceived, total: d.totalBytes, state: d.state, progress: Number(c.dataset.progress) };
    })()`);
    report.chunked = chunked;
    await cdp2.eval(`chrome.downloads.cancel(${id2})`);
    await cdp2.eval(`chrome.downloads.erase({id: ${id2}})`);

    report.verdict = (report.final && report.final.progress === 100 && report.samples.length >= 3 &&
      report.monitorClosedAfterEnding && chunked && chunked.total === 0 && chunked.progress < 92 &&
      report.samples.some(s => s.ratio !== null && Math.abs(s.progress / 100 - s.ratio) < 0.12)) ? 'PASS' : 'CHECK';

    wsEnd: {
      ws2.close();
      monWs.close();
      swWs.close();
    }
  } finally {
    browser.kill();
    py.kill();
    await sleep(300);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (err) {}
    console.log(JSON.stringify(report, null, 2));
  }
}

main().catch(err => { console.error('e2e failed:', err.message); process.exit(1); });
