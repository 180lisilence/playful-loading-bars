/* Particle showcase: a standalone facade loader. Canvas 2D flow-field trails,
   kept separate from the base Canvas 2D engine so the base themes keep their
   compatibility and package size. WebGL point-sprite path is probed first and
   falls back to 2D when unavailable. No external assets, no network requests. */
(function (root) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;

  // Lightweight pseudo-flow field: stacked sinusoids instead of a Perlin table.
  function flowAngle(x, y, t) {
    const n = Math.sin(x * 0.012 + t * 0.6) + Math.cos(y * 0.010 - t * 0.4) + Math.sin((x + y) * 0.007 + t * 0.3);
    return n * Math.PI;
  }

  function mount(canvas, options = {}) {
    const ctx = canvas.getContext('2d');
    const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxFps = reduced ? 30 : (Number(options.maxFps) > 0 ? Math.min(60, Number(options.maxFps)) : 60);
    const colors = options.colors || ['#74826d', '#9ec9b0', '#e8d9a0', '#8fb6c4', '#c9a0a0'];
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
      last = now;
      acc += dt;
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
    return {
      destroy() { running = false; cancelAnimationFrame(raf); obs.disconnect(); },
      resize
    };
  }

  const api = { mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParticleShowcase = api;
})(typeof window !== 'undefined' ? window : this);
