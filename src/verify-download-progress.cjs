#!/usr/bin/env node
/* Unit checks for the pure download-progress maths used by the extension monitor. */
'use strict';
const path = require('path');
const DP = require(path.join(__dirname, '..', 'extension', 'monitor', 'download-progress.js'));

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('pass  ' + name + (detail ? '  (' + detail + ')' : ''));
  else { failures++; console.error('FAIL  ' + name + (detail ? '  (' + detail + ')' : '')); }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// 1. real ratio from bytes / Content-Length
check('real ratio 50%', near(DP.realRatio({ bytesReceived: 5e6, totalBytes: 10e6 }), 0.5));
check('real ratio clamps above 100%', DP.realRatio({ bytesReceived: 11e6, totalBytes: 10e6 }) === 1);
check('real ratio null without total', DP.realRatio({ bytesReceived: 5e6 }) === null);
check('real ratio null when total is zero', DP.realRatio({ bytesReceived: 5e6, totalBytes: 0 }) === null);

// 2. unknown total: real bytes drive a capped pseudo curve
let prev = -1, monotonic = true;
for (let mb = 0; mb <= 40; mb += 0.5) {
  const p = DP.pseudoRatio({ bytesReceived: mb * 1024 * 1024 });
  if (p < prev) monotonic = false;
  if (p > 0.92) monotonic = false;
  prev = p;
}
check('pseudo curve monotonic and capped at 92%', monotonic);
check('pseudo zero bytes stays at zero', DP.pseudoRatio({ bytesReceived: 0 }) === 0);
check('pseudo 12MB is below cap', DP.pseudoRatio({ bytesReceived: 12 * 1024 * 1024 }) < 0.92);
check('pseudo 100MB is capped', near(DP.pseudoRatio({ bytesReceived: 100 * 1024 * 1024 }), 0.92, 1e-3));

// 3. state mapping
check('complete forces 100%', DP.targetRatio({ state: 'complete', bytesReceived: 1, totalBytes: 10 }) === 1);
check('unknown-total in progress uses pseudo', DP.targetRatio({ state: 'in_progress', bytesReceived: 6e6 }) > 0.1);

// 4. aggregate across parallel downloads
const a = { bytesReceived: 1e6, totalBytes: 4e6 };
const b = { bytesReceived: 3e6, totalBytes: 6e6 };
check('aggregate 40%', near(DP.aggregateRatio([a, b]), 0.4));
check('aggregate empty is zero', DP.aggregateRatio([]) === 0);
check('aggregate all complete is 100%', DP.aggregateRatio([{ state: 'complete' }, { state: 'complete' }]) === 1);
check('aggregate mixed complete stays under 100%', DP.aggregateRatio([{ state: 'complete', bytesReceived: 1, totalBytes: 1 }, { state: 'in_progress', bytesReceived: 1, totalBytes: 2 }]) <= 0.99);

// 5. smooth is monotonic, dt-aware and converges to the target
let shown = 0;
const dt = 1 / 60;
for (let i = 0; i < 240; i++) shown = DP.smooth(shown, 0.6, dt);
check('smooth converges near target', shown > 0.58 && shown <= 0.6, shown.toFixed(3));
check('smooth never exceeds target', DP.smooth(0.3, 0.2, dt) === 0.3);
check('smooth ignores regression', DP.smooth(0.7, 0.4, dt) === 0.7);
check('smooth clamps to 1', DP.smooth(0.99, 1, 1) === 1);

// 6. completion hold timer for the ending sequence
check('completion hold zero before 100%', DP.completionHold(0.9, 0, 1000, 3) === 0);
check('completion hold grows after 100%', near(DP.completionHold(1, 0, 2000, 3), 2));
check('completion hold zero without a start stamp', DP.completionHold(1, null, 2000, 3) === 0);

// 7. formatting helpers
check('formatBytes B', DP.formatBytes(900) === '900 B');
check('formatBytes MB', DP.formatBytes(5 * 1024 * 1024) === '5.00 MB');
check('formatBytes GB', DP.formatBytes(2.5 * 1024 * 1024 * 1024) === '2.50 GB');
check('formatEta seconds', DP.formatEta(42) === '42 秒');
check('formatEta minutes', DP.formatEta(95) === '1 分 35 秒');
check('formatEta empty when unknown', DP.formatEta(NaN) === '');

// 8. stage state machine
check('stage idle without task', DP.stageOf(null) === 'idle');
check('stage queued before bytes', DP.stageOf({ state: 'in_progress', bytesReceived: 0 }) === 'queued');
check('stage downloading after bytes', DP.stageOf({ state: 'in_progress', bytesReceived: 1024 }) === 'downloading');
check('stage paused', DP.stageOf({ state: 'in_progress', bytesReceived: 1024, paused: true }) === 'paused');
check('stage complete', DP.stageOf({ state: 'complete', bytesReceived: 1 }) === 'complete');
check('stage interrupted', DP.stageOf({ state: 'interrupted', bytesReceived: 100 }) === 'interrupted');
check('stage label covers every stage', Object.keys(DP.STAGE_LABEL).length === 6);

if (failures) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('Download progress maths passed: real ratio, unknown-total cap, aggregation, smoothing, completion hold, formatting.');
