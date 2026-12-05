#!/usr/bin/env node
/* Drive headless Edge over CDP to screenshot extension pages (no puppeteer needed).
   Usage: node scripts/capture-page.cjs --url <file://|chrome-extension://> --out shot.png
          node scripts/capture-page.cjs --extension extension --page monitor/monitor.html?demo=1 --out shot.png */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const ROOT = path.resolve(__dirname, '..');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const EXT_DIR = arg('extension', null);
const PAGE = arg('page', 'monitor/monitor.html?demo=1');
const OUT = arg('out', path.join(ROOT, 'dist', 'shots', 'page.png'));
const W = Number(arg('width', 560));
const H = Number(arg('height', 236));
const SCALE = Number(arg('scale', 2));
const WAIT = Number(arg('wait', 2600));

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

async function waitForDevtools(timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { return JSON.parse(await get(`http://127.0.0.1:${PORT}/json/version`)); }
    catch (err) { await new Promise(r => setTimeout(r, 200)); }
  }
  throw new Error('devtools endpoint did not start');
}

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
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }
}

(async () => {
  const profile = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'edge-cdp-'));
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`,
    '--allow-file-access-from-files', '--window-size=' + W + ',' + H
  ];
  if (EXT_DIR) {
    args.push(`--load-extension=${path.resolve(ROOT, EXT_DIR)}`,
      `--disable-extensions-except=${path.resolve(ROOT, EXT_DIR)}`);
  } else {
    args.push('--incognito');
  }
  const browser = spawn(EDGE, args, { stdio: 'ignore', windowsHide: true });
  try {
    await waitForDevtools(15000);

    let target;
    if (EXT_DIR) {
      // Find our extension's service worker (headless Edge also loads built-in extensions).
      let swTarget = null, swWs = null, swCdp = null;
      for (let attempt = 0; attempt < 30 && !swTarget; attempt++) {
        const targets = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
        for (const t of targets.filter(x => x.type === 'service_worker' && (x.url || '').startsWith('chrome-extension://'))) {
          try {
            const ws2 = new WebSocket(t.webSocketDebuggerUrl);
            await new Promise((resolve, reject) => {
              ws2.addEventListener('open', resolve, { once: true });
              ws2.addEventListener('error', reject, { once: true });
            });
            const cdp2 = new Cdp(ws2);
            await cdp2.send('Runtime.enable');
            const name = await cdp2.eval(`(chrome.runtime.getManifest && chrome.runtime.getManifest().name) || ''`);
            if (name === '像素下载进度条') { swTarget = t; swWs = ws2; swCdp = cdp2; break; }
            ws2.close();
          } catch (err) {}
        }
        if (!swTarget) await new Promise(r => setTimeout(r, 400));
      }
      if (!swTarget) throw new Error('extension service worker not found');
      const pageUrl = await swCdp.eval(`chrome.runtime.getURL(${JSON.stringify(PAGE)})`);
      await swCdp.eval(`chrome.windows.create({url: ${JSON.stringify(pageUrl)}, type: 'popup', width: ${W}, height: ${H}, focused: true})`);
      const deadline = Date.now() + 10000;
      while (!target && Date.now() < deadline) {
        const targets = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/list`));
        target = targets.find(t => t.type === 'page' && (t.url || '').includes(PAGE.split('?')[0]));
        if (!target) await new Promise(r => setTimeout(r, 300));
      }
      if (!target) throw new Error('extension page window did not open');
      swWs.close();
    } else {
      target = JSON.parse(await get(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(arg('url'))}`, 'PUT'));
    }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    const cdp = new Cdp(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: W, height: H, deviceScaleFactor: SCALE, mobile: false
    });
    await new Promise(r => setTimeout(r, WAIT));

    const probe = await cdp.send('Runtime.evaluate', {
      expression: arg('eval') || `(() => { const c = document.querySelector('canvas#stage');
        const mini = Array.from(document.querySelectorAll('canvas.mini')).map(x => ({
          w: x.width, h: x.height, css: x.getBoundingClientRect().width + 'x' + x.getBoundingClientRect().height,
          progress: x.dataset.progress, phase: x.dataset.phase }));
        return { title: document.title, url: location.href,
          progress: c && c.dataset.progress, phase: c && c.dataset.phase,
          sound: c && c.dataset.soundState, theme: document.body.className, mini }; })()`,
      returnByValue: true, awaitPromise: true
    });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
    console.log(JSON.stringify(probe.result.value));
    console.log(`${OUT}  ${fs.statSync(OUT).size} bytes`);
    ws.close();
  } finally {
    browser.kill();
    await new Promise(r => setTimeout(r, 200));
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (err) {}
  }
})().catch(err => { console.error('capture failed:', err.message); process.exit(1); });
