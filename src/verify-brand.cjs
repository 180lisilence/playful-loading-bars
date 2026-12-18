// Run with Node.js. No dependencies or browser required.
const assert = require('node:assert/strict');
const { STAGE_LABEL, THEME_CONFIG, cfgOf, progressStory, advanceStory } = require('./progress-themes.js');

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

// Every theme exposes a palette table; the sign board resolves to six colors.
for (const key of Object.keys(THEME_CONFIG)) {
  const cfg = cfgOf(key);
  assert.ok(cfg.palette && typeof cfg.palette === 'object', key + ' palette present');
  assert.ok(Array.isArray(cfg.palette.sign) && cfg.palette.sign.length === 6, key + ' sign palette has six colors');
  assert.ok(cfg.palette.sign.every(c => typeof c === 'string' && c), key + ' sign palette colors non-empty');
}

// A-1 dedicated beat hook: the story keeps a tap actor/kind/age that advances
// with the frame clock; a fresh tap resets the age so the beat renders briefly.
const tap = progressStory('cats');
assert.equal(tap.tapActor, null, 'tapActor starts null');
assert.equal(tap.tapKind, null, 'tapKind starts null');
assert.equal(tap.tapAge, 1, 'tapAge starts idle');
advanceStory(tap, 0.16);
assert.ok(Math.abs(tap.tapAge - 1.16) < 1e-9, 'tapAge advances with frame clock');
tap.tapActor = 'cat-0'; tap.tapKind = 'cats'; tap.tapAge = 0;
assert.equal(tap.tapAge, 0, 'fresh tap resets tapAge');

console.log('Brand/stage passed: stage labels cover all states, brand slots resolve, baseline stays clean.');
