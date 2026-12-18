// Run with Node.js. No dependencies or browser required.
const assert = require('node:assert/strict');
const { STAGE_LABEL, THEME_CONFIG, cfgOf } = require('./progress-themes.js');

// Stage labels cover every monitor/app state and expose the offline narrative.
for (const key of ['idle', 'loading', 'queued', 'offline', 'paused', 'complete', 'interrupted']) {
  assert.equal(typeof STAGE_LABEL[key], 'string', key + ' label present');
  assert.ok(STAGE_LABEL[key].length > 0, key + ' label non-empty');
}

// Every configured theme resolves a brand config with the known slots.
for (const key of Object.keys(THEME_CONFIG)) {
  const cfg = cfgOf(key);
  for (const slot of ['brandName', 'tagline', 'logo']) {
    assert.equal(typeof cfg[slot], 'string', key + '.' + slot + ' is a string');
  }
}

// Baseline brand slots are empty; overrides are the only source of brand text.
for (const key of Object.keys(THEME_CONFIG)) {
  assert.equal(THEME_CONFIG[key].brandName, '', key + ' baseline brandName empty');
  assert.equal(THEME_CONFIG[key].tagline, '', key + ' baseline tagline empty');
}

console.log('Brand/stage passed: stage labels cover all states, brand slots resolve, baseline stays clean.');
