/* Particle showcase: a standalone facade loader. Probes a WebGL point-sprite
   path first; when WebGL is unavailable or a shader/context init fails it
   falls back to the existing Canvas 2D flow-field trails. Kept separate from
   the base Canvas 2D engine so base themes keep their compatibility and
   package size. No external assets, no network requests. */
(function (root) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;

  // Lightweight pseudo-flow field: stacked sinusoids instead of a Perlin table.
  function flowAngle(x, y, t) {
    const n = Math.sin(x * 0.012 + t * 0.6) + Math.cos(y * 0.010 - t * 0.4) + Math.sin((x + y) * 0.007 + t * 0.3);
    return n * Math.PI;
  }

  function hexRgb(hex) {
    let h = (hex || '#ffffff').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  // --------------------------- WebGL point-sprite path ---------------------------
  const VERT = `
    attribute vec2 a_pos;
    attribute vec3 a_color;
    attribute float a_size;
    attribute float a_alpha;
    varying vec3 v_color;
    varying float v_alpha;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
      gl_PointSize = a_size;
      v_color = a_color;
      v_alpha = a_alpha;
    }`;
  const FRAG = `
    precision mediump float;
    varying vec3 v_color;
    varying float v_alpha;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d);
      if (r > 0.5) discard;
      float a = smoothstep(0.5, 0.28, r) * v_alpha;
      gl_FragColor = vec4(v_color, a);
    }`;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s); gl.deleteShader(s);
      throw new Error('shader compile: ' + log);
    }
    return s;
  }

  function probeGL(canvas) {
    try {
      const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: false, premultipliedAlpha: false })
              || canvas.getContext('experimental-webgl');
      if (!gl) return null;
      return gl;
    } catch (e) { return null; }
  }

  function mountGL(gl, canvas, options) {
    const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxFps = reduced ? 30 : (Number(options.maxFps) > 0 ? Math.min(60, Number(options.maxFps)) : 60);
    const DEFAULT_COLORS = ['#74826d', '#9ec9b0', '#e8d9a0', '#8fb6c4', '#c9a0a0'];
    const colors = ((options.colors && options.colors.length) ? options.colors : DEFAULT_COLORS).map(hexRgb);
    const count = Math.max(24, Number(options.count) || 160);
    const bg = hexRgb(options.background || '#0d1727');

    let W = 0, H = 0, dpr = 1, raf = 0, running = true;
    let last = performance.now(), acc = 0, particles = [];

    // Program + buffers
    let vs = null, fs = null, prog = null, buf = null;
    const cleanupGL = () => {
      if (buf && gl.deleteBuffer) { gl.deleteBuffer(buf); buf = null; }
      if (prog && gl.deleteProgram) { gl.deleteProgram(prog); prog = null; }
      if (vs && gl.deleteShader) { gl.deleteShader(vs); vs = null; }
      if (fs && gl.deleteShader) { gl.deleteShader(fs); fs = null; }
    };
    try {
      vs = compileShader(gl, gl.VERTEX_SHADER, VERT);
      fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('program link: ' + gl.getProgramInfoLog(prog));
      gl.useProgram(prog);

      buf = gl.createBuffer();
    } catch (initErr) {
      cleanupGL();
      throw initErr;
    }
    const stride = 7; // x, y, r, g, b, size, alpha
    const data = new Float32Array(count * stride);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const aColor = gl.getAttribLocation(prog, 'a_color');
    const aSize = gl.getAttribLocation(prog, 'a_size');
    const aAlpha = gl.getAttribLocation(prog, 'a_alpha');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(bg[0], bg[1], bg[2], 1);

    function seed() {
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        ci: Math.floor(Math.random() * colors.length),
        life: Math.random() * 100, speed: 0.4 + Math.random() * 0.8
      }));
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr));
      H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      seed();
      gl.clearColor(bg[0], bg[1], bg[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
      last = now; acc += dt;
      const interval = 1 / maxFps;
      if (acc < interval) { raf = requestAnimationFrame(frame); return; }
      acc = Math.max(0, acc - interval);

      // Translucent bg overlay leaves trails instead of a full clear.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(bg[0], bg[1], bg[2], 0.16);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const t = now / 1000;
      let o = 0;
      for (const p of particles) {
        const a = flowAngle(p.x, p.y, t);
        p.x += Math.cos(a) * p.speed;
        p.y += Math.sin(a) * p.speed;
        p.life -= 1;
        if (p.x < 0 || p.x > W || p.y < 0 || p.y > H || p.life < 0) {
          p.x = Math.random() * W; p.y = Math.random() * H; p.life = 40 + Math.random() * 80;
        }
        const cx = (p.x / W) * 2 - 1;
        const cy = 1 - (p.y / H) * 2;
        const col = colors[p.ci];
        const fade = clamp(p.life / 30, 0, 1);
        data[o++] = cx; data[o++] = cy;
        data[o++] = col[0]; data[o++] = col[1]; data[o++] = col[2];
        data[o++] = (2.2 + Math.random() * 1.6) * dpr;
        data[o++] = 0.55 * fade;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      const F = gl.FLOAT;
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, F, false, stride * 4, 0);
      gl.enableVertexAttribArray(aColor); gl.vertexAttribPointer(aColor, 3, F, false, stride * 4, 8);
      gl.enableVertexAttribArray(aSize); gl.vertexAttribPointer(aSize, 1, F, false, stride * 4, 20);
      gl.enableVertexAttribArray(aAlpha); gl.vertexAttribPointer(aAlpha, 1, F, false, stride * 4, 24);
      gl.drawArrays(gl.POINTS, 0, count);

      raf = requestAnimationFrame(frame);
    }

    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    const onContextLost = (ev) => { ev.preventDefault(); running = false; cancelAnimationFrame(raf); };
    canvas.addEventListener('webglcontextlost', onContextLost);
    raf = requestAnimationFrame(frame);
    return {
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        obs.disconnect();
        canvas.removeEventListener('webglcontextlost', onContextLost);
        cleanupGL();
      },
      resize
    };
  }

  // --------------------------- Canvas 2D fallback path ---------------------------
  function mount2D(canvas, options) {
    const ctx = canvas.getContext('2d');
    const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxFps = reduced ? 30 : (Number(options.maxFps) > 0 ? Math.min(60, Number(options.maxFps)) : 60);
    const colors = (options.colors && options.colors.length)
      ? options.colors
      : ['#74826d', '#9ec9b0', '#e8d9a0', '#8fb6c4', '#c9a0a0'];
    const count = Math.max(24, Number(options.count) || 160);
    let W = 0, H = 0, dpr = 1, raf = 0, running = true;
    let last = performance.now(), acc = 0, particles = [];

    function seed() {
      particles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H, px: 0, py: 0,
        c: colors[i % colors.length], life: Math.random() * 100,
        speed: 0.4 + Math.random() * 0.8
      }));
      for (const p of particles) { p.px = p.x; p.py = p.y; }
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr));
      H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      seed();
      ctx.fillStyle = options.background || '#0d1727';
      ctx.fillRect(0, 0, W, H);
    }

    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
      last = now; acc += dt;
      const interval = 1 / maxFps;
      if (acc < interval) { raf = requestAnimationFrame(frame); return; }
      acc = Math.max(0, acc - interval);

      // Translucent fade leaves motion trails without a full clear each frame.
      ctx.fillStyle = 'rgba(13,23,39,.18)';
      ctx.fillRect(0, 0, W, H);
      const t = now / 1000;
      for (const p of particles) {
        const a = flowAngle(p.x, p.y, t);
        p.px = p.x; p.py = p.y;
        p.x += Math.cos(a) * p.speed;
        p.y += Math.sin(a) * p.speed;
        p.life -= 1;
        if (p.x < 0 || p.x > W || p.y < 0 || p.y > H || p.life < 0) {
          p.x = Math.random() * W; p.y = Math.random() * H;
          p.px = p.x; p.py = p.y; p.life = 40 + Math.random() * 80;
        }
        ctx.strokeStyle = p.c;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1 * dpr;
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }

    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(canvas);
    raf = requestAnimationFrame(frame);
    return { destroy() { running = false; cancelAnimationFrame(raf); obs.disconnect(); }, resize };
  }

  function mount(canvas, options = {}) {
    // Probe WebGL first; any init failure throws and we fall back to 2D.
    let gl = null;
    try { gl = probeGL(canvas); } catch (e) { gl = null; }
    if (gl) {
      try { return mountGL(gl, canvas, options); }
      catch (e) { gl = null; } // shader/link failure -> 2D fallback
    }
    return mount2D(canvas, options);
  }

  const api = { mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParticleShowcase = api;
})(typeof window !== 'undefined' ? window : this);
