/* Local Web Audio score for the mountain mail train. All sounds are synthesized. */
const RailAudio = (() => {
  'use strict';

  let context;
  let master;
  let noiseBuffer;
  let pendingResume;
  let muted = false;
  let lastAxle;
  let lastPiston;
  let enginePan = -0.6;
  const cooldown = new Map();
  const voices = new Set();
  const floor = 0.0001;

  function silence() {
    if (!context || !master) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, 0.008);
    for (const source of voices) {
      try { source.stop(now + 0.04); } catch (_) { /* Already released. */ }
    }
    lastAxle = undefined;
    lastPiston = undefined;
  }

  function restoreGain() {
    if (!context || !master || muted || document.hidden) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.68, now, 0.012);
  }

  function unlock() {
    const Constructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Constructor) return Promise.resolve(false);
    try {
      if (!context || context.state === 'closed') {
        context = new Constructor();
        master = context.createGain();
        master.gain.value = muted || document.hidden ? 0 : 0.68;
        master.connect(context.destination);
        const samples = Math.ceil(context.sampleRate * 1.25);
        noiseBuffer = context.createBuffer(1, samples, context.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples; i++) data[i] = Math.random() * 2 - 1;
      }
      if (context.state === 'running') return Promise.resolve(true);
      if (!pendingResume) {
        // Call resume inside the pointer/key event, before crossing a Promise boundary.
        pendingResume = context.resume().then(() => context.state === 'running', () => false)
          .finally(() => { pendingResume = undefined; });
      }
      return pendingResume;
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function toggle() {
    muted = !muted;
    if (muted) silence();
    else {
      unlock();
      restoreGain();
    }
    return muted;
  }

  function connectVoice(source, filter, start, duration, gain, attack, hold, pan) {
    const envelope = context.createGain();
    const volume = envelope.gain;
    const peakTime = start + attack;
    volume.setValueAtTime(floor, start);
    volume.exponentialRampToValueAtTime(gain, peakTime);
    if (hold) volume.exponentialRampToValueAtTime(gain * 0.91, peakTime + hold);
    volume.exponentialRampToValueAtTime(floor, start + duration);
    const tail = filter ? source.connect(filter) : source;
    tail.connect(envelope);
    const panner = context.createStereoPanner ? context.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      envelope.connect(panner);
      panner.connect(master);
    } else envelope.connect(master);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      if (filter) filter.disconnect();
      envelope.disconnect();
      if (panner) panner.disconnect();
    };
    source.stop(start + duration + 0.012);
  }

  function tone(hz, duration, gain, delay, pan, options = {}) {
    const start = context.currentTime + delay;
    const source = context.createOscillator();
    source.type = options.wave || 'sine';
    source.frequency.setValueAtTime(hz * (options.entry || 1), start);
    source.frequency.exponentialRampToValueAtTime(hz, start + duration * 0.25);
    if (options.tail) {
      source.frequency.setValueAtTime(hz, start + duration * 0.62);
      source.frequency.exponentialRampToValueAtTime(hz * options.tail, start + duration);
    }
    source.start(start);
    connectVoice(source, null, start, duration, gain, options.attack || 0.004, options.hold || 0, pan);
  }

  function breath(hz, duration, gain, delay, pan, q = 0.75) {
    const start = context.currentTime + delay;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(hz, start);
    filter.frequency.exponentialRampToValueAtTime(hz * 0.67, start + duration);
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.start(start, Math.random() * 0.4);
    connectVoice(source, filter, start, duration, gain, Math.min(0.018, duration * 0.15), 0, pan);
  }

  function steamWhistle(delay, level, pan, duration) {
    // Three pipes speak at slightly different pressures. A softer answer comes off the opposite ridge.
    for (const [frequency, offset, volume] of [[403, 0, 0.132], [506, 0.022, 0.086], [605, 0.037, 0.052]]) {
      tone(frequency, duration, volume * level, delay + offset, pan, {
        entry: 0.925, tail: 0.94, wave: 'triangle', attack: 0.075, hold: duration * 0.43
      });
    }
    breath(1730, duration * 0.78, 0.095 * level, delay, pan);
  }

  function bronzeBell(hz, level, delay, pan) {
    for (const [ratio, duration, volume] of [[1, 0.91, 0.11], [2.41, 0.42, 0.039], [3.82, 0.15, 0.018]]) {
      tone(hz * ratio, duration, level * volume, delay, pan);
    }
  }

  function hammer(delay, level, pan) {
    tone(1072, 0.19, 0.085 * level, delay, pan);
    tone(1770, 0.078, 0.042 * level, delay, pan);
    breath(2450, 0.046, 0.139 * level, delay, pan);
  }

  function axle(delay, level, pan) {
    breath(1390, 0.042, 0.082 * level, delay, pan);
    tone(173, 0.067, 0.072 * level, delay, pan, { tail: 0.61, wave: 'triangle' });
  }
  function tamp(delay, level) {
    const pan=enginePan+0.09;
    tone(104,0.065,0.077*level,delay,pan,{entry:1.35,tail:0.68,wave:'triangle'});
    breath(1170,0.058,0.062*level,delay,pan,0.52);
  }

  function event(id, pan=enginePan) {
    if (id === 'restart') {
      lastAxle = lastPiston = undefined;
      cooldown.clear();
      silence();
      if (context && !muted && !document.hidden) {
        // Let the previous run's envelope release before restoring the bus.
        master.gain.setTargetAtTime(0.68, context.currentTime + 0.045, 0.012);
      }
      return;
    }
    if (!context || muted || document.hidden || (context.state !== 'running' && !pendingResume)) return;
    const now = context.currentTime;
    const limits = { whistle: 0.45, worker: 0.2, aligner: 0.26, ballast: 0.36, sleeper: 0.28, flagger: 0.25, crane: 0.35, tamper: 0.32, tieDown: 0.13, tampStroke: 0.10, signal: 0.13, station: 0.3, mail: 0.15, bird: 0.29, track: 0.12, arrive: 1.5, star: 1,
      hop: 0.035, footfall: 0.035, salute: 0.55, fireworkLift: 0.25, fireworkBloom: 0.35 };
    if (!(id in limits) || now - (cooldown.get(id) ?? -Infinity) < limits[id]) return;
    cooldown.set(id, now);
    switch (id) {
      case 'hop':
        // Rustling clothes in the crouch, then a light rising note on take-off.
        breath(1190, 0.055, 0.073, 0, pan);
        tone(464, 0.147, 0.066, 0.074, pan, {entry:0.56,tail:1.18,wave:'triangle',attack:0.009});
        break;
      case 'footfall':
        tone(150, 0.064, 0.085, 0, pan, {entry:1.17,tail:.67,wave:'triangle'});
        breath(1260, 0.072, 0.088, 0.012, pan, 0.62);
        break;
      case 'salute':
        for(const delay of [0,0.16]) {
          breath(960,0.18,0.155,delay,pan,0.54);
          tone(172,0.14,0.061,delay,pan,{tail:0.57,wave:'triangle'});
        }
        break;
      case 'fireworkLift':
        breath(2090,0.4,0.115,0,pan,0.75);
        tone(1110,0.42,0.038,0,pan,{entry:0.44,tail:1.27,attack:0.084,hold:.09});
        break;
      case 'fireworkBloom':
        // A soft, wide report; the short delayed answer comes from the other side of the valley.
        breath(675,0.40,0.21,0,pan,0.50);
        tone(109,0.31,0.105,0,pan,{entry:1.4,tail:0.6});
        breath(520,0.28,0.074,.23,-pan*.65,.54);
        for(const [i,delay] of [.075,.13,.22,.32,.46].entries()) {
          breath(2570+i*160,.052,.097-i*.009,delay,pan+(i%2?.13:-.13),1.18);
        }
        break;
      case 'whistle':
        steamWhistle(0, 1, enginePan, 0.72);
        steamWhistle(0.42, 0.19, -enginePan * 0.7, 0.73);
        break;
      case 'worker':
        hammer(0, 1, enginePan + 0.06);
        hammer(0.18, 0.65, enginePan + 0.06);
        break;
      case 'aligner':
        // Iron lever sliding against a rail, then the short ring of the joint seating.
        breath(1250, 0.14, 0.11, 0, enginePan + 0.1, 1.2);
        tone(612, 0.1, 0.044, 0.11, enginePan + 0.1, { tail: 0.91, wave: 'triangle' });
        break;
      case 'ballast':
        for (const [i,hz] of [740,1820,1130,2460].entries()) {
          breath(hz, 0.08-i*0.013, 0.092-i*0.014, 0.035+i*0.045, enginePan + 0.13);
        }
        break;
      case 'sleeper':
        tone(167, 0.106, 0.11, 0, enginePan + 0.15, { entry: 1.45, tail: 0.71, wave: 'triangle' });
        breath(840, 0.06, 0.1, 0, enginePan + 0.15);
        break;
      case 'flagger':
        breath(1850, 0.125, 0.088, 0, enginePan + 0.19);
        breath(2440, 0.09, 0.055, 0.16, enginePan + 0.19);
        break;
      case 'crane':
        // A brief winch whirr and the little chain running over the pulley.
        tone(238, 0.24, 0.064, 0, enginePan + 0.15, {entry:0.66,tail:0.86,wave:'triangle',attack:0.03});
        for (const delay of [0.04,0.105,0.17]) breath(2210, 0.027, 0.073, delay, enginePan + 0.15, 1.4);
        break;
      case 'tamper':
        for (const delay of [0,0.078,0.156]) tamp(delay,0.9);
        break;
      case 'tieDown':
        tone(182, 0.083, 0.064, 0, enginePan + 0.12, {entry:1.26,tail:0.7,wave:'triangle'});
        breath(655, 0.054, 0.052, 0, enginePan + 0.12);
        break;
      case 'tampStroke':
        tamp(0,0.42);
        break;
      case 'signal':
        breath(730, 0.115, 0.21, 0, -0.12);
        tone(285, 0.116, 0.12, 0.071, -0.12, { tail: 0.58, wave: 'triangle' });
        tone(936, 0.104, 0.053, 0.086, -0.12);
        break;
      case 'station':
        bronzeBell(665, 1, 0, 0.62);
        bronzeBell(665, 0.77, 0.27, 0.62);
        break;
      case 'bird': {
        const pan = (enginePan + 0.62) * 0.5;
        tone(2460, 0.087, 0.083, 0, pan, { entry: 0.76, tail: 0.96, attack: 0.012, hold: 0.019 });
        tone(2820, 0.137, 0.073, 0.135, pan, { entry: 0.84, tail: 0.65, attack: 0.01, hold: 0.042 });
        break;
      }
      case 'mail':
        breath(3300, 0.097, 0.18, 0, enginePan - 0.08, 0.64);
        breath(2250, 0.16, 0.132, 0.083, enginePan - 0.08, 1.15);
        tone(554, 0.105, 0.035, 0.19, enginePan - 0.08, { wave: 'triangle' });
        break;
      case 'track':
        axle(0, 1.75, enginePan);
        breath(720, 0.18, 0.12, 0.03, enginePan);
        axle(0.14, 0.67, -enginePan * 0.45);
        break;
      case 'arrive':
        [392, 493.88, 587.33].forEach((hz, index) => bronzeBell(hz, 0.74, 0.17 * index, 0.58));
        breath(1050, 0.72, 0.16, 0, enginePan);
        break;
      case 'star':
        [783.99, 987.77, 1318.51, 1567.98].forEach((hz, index) => {
          tone(hz, 0.73, 0.066 - index * 0.007, index * 0.14, 0.52 - index * 0.15);
          tone(hz * 2.03, 0.23, 0.017, index * 0.14, 0.52 - index * 0.15);
        });
        break;
    }
  }

  function step(s) {
    enginePan = Math.max(-0.7, Math.min(0.7, (s.engineX - 400) / 510));
    const joint = Math.floor(s.engineX / 18);
    const stroke = Math.floor(s.engineX / 6);
    if (context && context.state === 'running' && !document.hidden && !muted && s.speed > 0.3) {
      // Count crossings in world space; a dropped frame or a background tab never builds up queued clicks.
      if (lastAxle !== undefined && joint > lastAxle && joint - lastAxle < 3) {
        axle(0, 0.88, enginePan);
        axle(Math.min(0.127, 1.75 / s.speed), 0.48, enginePan - 0.07);
      }
      if (lastPiston !== undefined && stroke > lastPiston && stroke - lastPiston < 4) {
        const accent = stroke % 4 === 0;
        const duration = Math.max(0.07, Math.min(0.17, 2.4 / s.speed));
        breath(accent ? 780 : 590, duration, accent ? 0.098 : 0.061, 0, enginePan);
      }
    }
    lastAxle = joint;
    lastPiston = stroke;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
    else restoreGain();
  });
  return { unlock, toggle, event, step, get muted() { return muted; }, get unlocked() { return context?.state === 'running'; } };
})();
