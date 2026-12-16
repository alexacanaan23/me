// "a race with a moving finish line": a scroll-driven illustration and the three steps across.
// Everything is drawn from scroll position, so scrolling back up rewinds it.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a));         // 0→1 while t goes a→b
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const pop = t => t <= 0 ? 0 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);  // overshoots, then settles

  const race = document.querySelector('.race');
  if (race) initRace(race);
  const across = document.querySelector('.across');
  if (across) initAcross(across);

  // ── THE RACE ──────────────────────────────────────────────────────────────
  // Story time T comes from which note is in the middle of the screen:
  //   0 a question · 1 one dot · 2 dots multiply · 3 they change shape and color
  //   4 they gather into a wave chasing a runner · 5 the finish line slides away · 6 the wave crashes
  function initRace(root) {
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const steps = [...root.querySelectorAll('.race-step')];
    // a sketchbook palette: graphite pencil and watercolor pigments
    const GRAPHITE = 'rgba(55, 52, 48, 0.78)', GRAPHITE_SOFT = 'rgba(55, 52, 48, 0.32)';
    const BLUE = '#2f6fd6';
    const PALETTE = ['#6a4bc4', '#d94a8c', '#e0703a', '#2f6fd6', '#e6b31e'];
    const SHAPES = ['square', 'triangle', 'diamond', 'ring', 'circle', 'triangle', 'square'];
    const TYPE = "Avenir, 'Avenir Next', Helvetica, Arial, sans-serif";
    let W = 0, H = 0, parts = [], visible = false, frame = null;

    // the same "random" layout on every visit
    function rng(seed) {
      return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    // a fixed wobble for pencil marks, so lines don't shimmer from frame to frame
    const wobble = (a, b, c) => {
      const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
      return (v - Math.floor(v)) * 2 - 1;
    };

    // ── watercolor: each shape is a few uneven, see-through layers of pigment ──
    function outline(kind) {
      const pts = [];
      const edge = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) pts.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]); };
      if (kind === 'circle' || kind === 'ring') for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; pts.push([Math.cos(a), Math.sin(a)]); }
      else if (kind === 'square') { edge(-0.9, -0.9, 0.9, -0.9, 5); edge(0.9, -0.9, 0.9, 0.9, 5); edge(0.9, 0.9, -0.9, 0.9, 5); edge(-0.9, 0.9, -0.9, -0.9, 5); }
      else if (kind === 'diamond') { edge(0, -1.2, 1, 0, 5); edge(1, 0, 0, 1.2, 5); edge(0, 1.2, -1, 0, 5); edge(-1, 0, 0, -1.2, 5); }
      else { edge(0, -1.15, 1.05, 0.8, 6); edge(1.05, 0.8, -1.05, 0.8, 6); edge(-1.05, 0.8, 0, -1.15, 6); }
      return pts;
    }
    function washLayers(kind, r) {
      const base = outline(kind);
      return [0, 1, 2].map(k => {
        const grow = 0.9 + k * 0.09 + r() * 0.05, dx = (r() - 0.5) * 0.18, dy = (r() - 0.5) * 0.18;
        return base.map(([x, y]) => { const j = 1 + (r() - 0.5) * 0.22; return [x * grow * j + dx, y * grow * j + dy]; });
      });
    }
    function wash(layers, s, color, ring, alpha) {
      ctx.fillStyle = ctx.strokeStyle = color;
      layers.forEach((pts, k) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s));
        ctx.closePath();
        if (ring) { ctx.globalAlpha = alpha * 0.32; ctx.lineWidth = s * 0.42; ctx.stroke(); return; }
        ctx.globalAlpha = alpha * (k ? 0.2 : 0.3);
        ctx.fill();
        // pigment pools at the edge of the first layer as it dries
        if (k === 0) { ctx.globalAlpha = alpha * 0.4; ctx.lineWidth = Math.max(0.8, s * 0.09); ctx.stroke(); }
      });
    }

    function build() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = rng(11);
      const n = Math.round(clamp(W * H / 7000, 70, 190));
      parts = [];
      for (let i = 0; i < n; i++) {
        // where this piece sits in the wave: wx 0 = back, 1 = crest; wy = height above the ground
        let wx, wy, curl = false;
        if (i % 5 === 4) {                      // some pieces form the lip, curling over from the top
          const a = (110 - r() * 155) * Math.PI / 180;
          const rad = 0.17 + r() * 0.06;
          wx = 0.97 + Math.cos(a) * rad; wy = 0.74 + Math.sin(a) * rad; curl = true;
        } else {                                // the rest fill the body, thickest near its face
          wx = Math.pow(r(), 0.6);
          wy = Math.sqrt(r()) * Math.pow(Math.sin(wx * Math.PI / 2), 1.5) * 0.92;
        }
        const kind = SHAPES[i % SHAPES.length];
        parts.push({
          // the first piece is the lone dot in the middle
          x: i === 0 ? 0.5 : 0.05 + r() * 0.9,
          y: i === 0 ? 0.24 : 0.1 + r() * 0.8,
          birth: i === 0 ? 0.55 : 1.45 + (i / n) * 0.95 + r() * 0.1,
          morph: 2.45 + r() * 0.85,
          shape: kind,
          color: PALETTE[Math.floor(r() * PALETTE.length)],
          size: i === 0 ? 12 : 5 + r() * 8,
          rot: r() * Math.PI * 2, spin: (r() - 0.5) * 2.4,
          ph: r() * Math.PI * 2,
          dot: washLayers('circle', r), blot: washLayers(kind, r),
          wx, wy, curl
        });
      }
    }

    // how far through the story the reader is, from where each note sits on screen
    function storyTime() {
      const mid = innerHeight / 2;
      const c = steps.map(s => { const b = s.getBoundingClientRect(); return b.top + b.height / 2 - mid; });
      if (c[0] > 0) return -c[0] / (c[1] - c[0]);
      for (let i = 0; i < c.length - 1; i++) if (c[i + 1] > 0) return i + -c[i] / (c[i + 1] - c[i]);
      const last = c.length - 1;
      return last + -c[last] / (c[last] - c[last - 1]);
    }

    // ── pencil: every line is drawn twice, a firm pass and a faint one, each a little off ──
    function pencil(pts, id, width = 1.6) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [[GRAPHITE, width, 1.1], [GRAPHITE_SOFT, width * 0.7, 2.2]].forEach(([color, w, j], pass) => {
        ctx.strokeStyle = color; ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          const px = x + wobble(id, i, pass) * j, py = y + wobble(id, i, pass + 7) * j;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      });
    }
    // a limb or line with a few points along it, so the pencil can wander
    const along = (a, b, n = 3) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);

    function runner(x, ground, h, phase, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const w = Math.max(1.6, h * 0.024);
      const bob = Math.abs(Math.sin(phase)) * h * 0.04;
      const hip = [x, ground - h * 0.48 - bob];
      const shoulder = [x + h * 0.1, ground - h * 0.83 - bob];
      const thigh = h * 0.27, shin = h * 0.26, upper = h * 0.2, fore = h * 0.18;
      let id = 1;
      const limb = (from, a1, l1, a2, l2) => {
        const k = [from[0] + Math.sin(a1) * l1, from[1] + Math.cos(a1) * l1];
        const f = [k[0] + Math.sin(a2) * l2, k[1] + Math.cos(a2) * l2];
        pencil([...along(from, k, 2), ...along(k, f, 2).slice(1)], id++, w);
      };
      for (const side of [0, Math.PI]) {
        const s = Math.sin(phase + side);
        const t = s * 0.75;                                        // thigh swings forward and back
        limb(hip, t, thigh, t - 0.25 - 1.1 * Math.max(0, Math.cos(phase + side)), shin);   // knee folds on the back swing
        const a = -s * 0.85;                                       // arms swing opposite the legs
        limb(shoulder, a, upper, a + 1.5, fore);
      }
      pencil(along(hip, shoulder, 3), id++, w);
      // the head: a loose pencil loop with a light wash of graphite
      const hx = shoulder[0] + h * 0.05, hy = shoulder[1] - h * 0.11, hr = h * 0.085;
      ctx.fillStyle = 'rgba(55, 52, 48, 0.14)';
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      pencil(Array.from({ length: 15 }, (_, i) => { const a = i / 13 * Math.PI * 2 - 0.6; return [hx + Math.cos(a) * hr, hy + Math.sin(a) * hr]; }), 40, w);
      ctx.restore();
    }

    function finishLine(x, ground, h, alpha) {
      if (alpha <= 0 || x > W + 40) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sq = Math.max(8, h * 0.055), top = ground - h, cols = 2;
      // shaded squares: quick diagonal hatching, like a pencil filling in a checkerboard
      ctx.strokeStyle = GRAPHITE_SOFT; ctx.lineWidth = 1;
      for (let row = 0; row * sq < h; row++)
        for (let col = 0; col < cols; col++) {
          if ((row + col) % 2) continue;
          const y0 = top + row * sq, x0 = x + col * sq, hh = Math.min(sq, h - row * sq);
          ctx.beginPath();
          for (let k = -sq; k < sq; k += 3) { ctx.moveTo(x0 + Math.max(0, k), y0 + Math.max(0, -k)); ctx.lineTo(x0 + Math.min(sq, k + hh), y0 + Math.min(hh, sq - k)); }
          ctx.stroke();
        }
      pencil([[x, ground], [x, top], [x + sq * cols, top], [x + sq * cols, ground]], 60, 1.4);
      ctx.translate(x + sq, top - 14); ctx.rotate(-0.04);
      ctx.fillStyle = 'rgba(43, 41, 37, 0.85)'; ctx.textAlign = 'center';
      ctx.font = `italic 700 ${Math.round(clamp(h * 0.1, 15, 22))}px ${TYPE}`;
      ctx.fillText('finish', 0, 0);
      ctx.restore();
    }

    function draw(now) {
      const T = storyTime();
      ctx.clearRect(0, 0, W, H);
      const live = reduceMotion ? 0 : now;

      const ground = H * 0.8;
      const waveW = Math.min(W * 0.36, 440), waveH0 = Math.min(H * 0.5, 400);
      const narrow = W < 700;
      const gather = seg(T, 3.35, 4.35);                 // pieces flow into the wave
      const slide = ease(seg(T, 4.4, 5.25));             // finish line moves away
      const crash = seg(T, 5.3, 5.95);                   // the wave breaks (done before the scene scrolls off)
      const waveH = waveH0 * (1 + 0.18 * slide);
      const crest = lerp(-waveW * 0.15, W * 0.31, ease(seg(T, 3.35, 5.3))) + crash * W * 0.08;
      const runX = lerp(-W * 0.08, W * (narrow ? 0.34 : 0.42), ease(seg(T, 3.45, 4.5))) + slide * W * 0.05 + crash * W * 0.04;
      const runA = seg(T, 3.45, 3.75) * (1 - seg(T, 5.7, 5.95));
      const figH = clamp(H * 0.16, 70, 130);

      // the track: a long pencil line
      if (runA > 0) {
        ctx.save(); ctx.globalAlpha = runA * 0.6;
        pencil(Array.from({ length: Math.ceil(W / 90) + 1 }, (_, i) => [i * 90, ground + 2]), 80, 1.2);
        ctx.restore();
      }
      finishLine(lerp(W * (narrow ? 0.66 : 0.5), W * 1.15, slide), ground, figH * 1.6, seg(T, 3.7, 4.2));

      for (const p of parts) {
        const born = pop(seg(T, p.birth, p.birth + 0.22));
        if (born <= 0) continue;
        const m = ease(seg(T, p.morph, p.morph + 0.4));
        // scattered spot, drifting a little
        let x = p.x * W + Math.sin(live * 0.0007 + p.ph) * 5;
        let y = p.y * H + Math.cos(live * 0.0009 + p.ph) * 5;
        // spot in the wave, rolling gently
        const g = ease(clamp(gather * 1.25 - p.wx * 0.25));
        const wxp = crest - (1 - p.wx) * waveW;
        const wyp = ground - p.wy * waveH + Math.sin(live * 0.003 + p.wx * 7) * 4;
        x = lerp(x, wxp, g); y = lerp(y, wyp, g);
        // the crash: every piece falls forward from where it stands (the tallest fall furthest), then melts away
        let alpha = 1, size = p.size * born;
        if (crash > 0) {
          const turn = ease(crash) * 1.35;
          const up = ground - y;                         // height above the ground
          x += up * Math.sin(turn) + crash * waveW * (p.curl ? 0.45 : 0.25);
          y = ground - up * Math.cos(turn) * (1 - crash * 0.6);
          alpha = 1 - seg(crash, 0.4 + (1 - p.wy) * 0.2, 1);
          size *= 1 - crash * 0.35;
        }
        if (alpha <= 0) continue;
        ctx.save();
        ctx.globalCompositeOperation = 'darken';       // overlapping washes deepen without going muddy
        ctx.translate(x, y);
        ctx.rotate(p.rot + T * p.spin + crash * p.spin * 3);
        // the blue dot fades away as its new shape and color bloom in
        if (m < 1) wash(p.dot, size * (1 - m * 0.5), BLUE, false, alpha * (1 - m));
        if (m > 0) wash(p.blot, size * (0.5 + m * 0.5), p.color, p.shape === 'ring', alpha * m);
        ctx.restore();
      }

      if (runA > 0) runner(runX, ground, figH, reduceMotion ? 0.9 : now * 0.011, runA);
    }

    function loop(now) {
      draw(now);
      frame = visible ? requestAnimationFrame(loop) : null;
    }
    // only animate while the race is on screen
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    }).observe(root);
    addEventListener('resize', () => { build(); draw(performance.now()); });
    build();
    draw(performance.now());
  }

  // ── THE THREE STEPS ───────────────────────────────────────────────────────
  // each step slides in from its side; a line threads through the numbers as you scroll
  function initAcross(root) {
    const items = [...root.querySelectorAll('li')];
    const svg = root.querySelector('.across-line');
    const path = svg.querySelector('path');
    let len = 0;
    root.classList.add('armed');

    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.5 });
    items.forEach(li => reduceMotion ? li.classList.add('in') : io.observe(li));

    function layout() {
      const box = root.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      const pts = items.map(li => {
        const n = li.querySelector('.across-n').getBoundingClientRect();
        return [n.left - box.left + n.width / 2, n.top - box.top + n.height / 2];
      });
      // out of each number sideways (above its text), then a soft turn down into the next number
      let d = `M ${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const r = Math.min(90, Math.abs(x1 - x0) * 0.5, (y1 - y0) * 0.6);
        d += ` L ${x1 - Math.sign(x1 - x0) * r} ${y0} Q ${x1} ${y0}, ${x1} ${y0 + r} L ${x1} ${y1}`;
      }
      path.setAttribute('d', d);
      len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      update();
    }
    function update() {
      const box = root.getBoundingClientRect();
      const p = reduceMotion ? 1 : clamp((innerHeight * 0.7 - box.top) / box.height);
      path.style.strokeDashoffset = `${len * (1 - p)}`;
    }
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', layout);
    document.fonts ? document.fonts.ready.then(layout) : layout();
    layout();
  }
})();
