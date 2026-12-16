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
    const INK = '#1a1a1a', BLUE = '#0066ff';
    const PALETTE = ['#7c3aed', '#e0218a', '#f25c05', '#0066ff', '#ffc400'];
    const SHAPES = ['square', 'triangle', 'diamond', 'ring', 'circle', 'triangle', 'square'];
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
        parts.push({
          // the first piece is the lone dot in the middle
          x: i === 0 ? 0.5 : 0.05 + r() * 0.9,
          y: i === 0 ? 0.24 : 0.1 + r() * 0.8,
          birth: i === 0 ? 0.55 : 1.45 + (i / n) * 0.95 + r() * 0.1,
          morph: 2.45 + r() * 0.85,
          shape: SHAPES[i % SHAPES.length],
          color: PALETTE[Math.floor(r() * PALETTE.length)],
          size: i === 0 ? 11 : 4.5 + r() * 7.5,
          rot: r() * Math.PI * 2, spin: (r() - 0.5) * 2.4,
          ph: r() * Math.PI * 2,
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

    // ── drawing helpers ──
    function shape(kind, s) {
      ctx.beginPath();
      if (kind === 'circle' || kind === 'ring') ctx.arc(0, 0, s, 0, Math.PI * 2);
      else if (kind === 'square') ctx.roundRect(-s * 0.9, -s * 0.9, s * 1.8, s * 1.8, s * 0.25);
      else if (kind === 'diamond') { ctx.moveTo(0, -s * 1.2); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.2); ctx.lineTo(-s, 0); ctx.closePath(); }
      else { ctx.moveTo(0, -s * 1.15); ctx.lineTo(s * 1.05, s * 0.8); ctx.lineTo(-s * 1.05, s * 0.8); ctx.closePath(); }
      if (kind === 'ring') { ctx.lineWidth = s * 0.45; ctx.stroke(); } else ctx.fill();
    }

    function runner(x, ground, h, phase, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = INK; ctx.fillStyle = INK;
      ctx.lineWidth = Math.max(2, h * 0.035); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const bob = Math.abs(Math.sin(phase)) * h * 0.04;
      const hip = [x, ground - h * 0.48 - bob];
      const shoulder = [x + h * 0.1, ground - h * 0.83 - bob];
      const thigh = h * 0.27, shin = h * 0.26, upper = h * 0.2, fore = h * 0.18;
      const limb = (from, a1, l1, a2, l2) => {
        const k = [from[0] + Math.sin(a1) * l1, from[1] + Math.cos(a1) * l1];
        const f = [k[0] + Math.sin(a2) * l2, k[1] + Math.cos(a2) * l2];
        ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...k); ctx.lineTo(...f); ctx.stroke();
      };
      for (const side of [0, Math.PI]) {
        const s = Math.sin(phase + side);
        const t = s * 0.75;                                        // thigh swings forward and back
        limb(hip, t, thigh, t - 0.25 - 1.1 * Math.max(0, Math.cos(phase + side)), shin);   // knee folds on the back swing
        const a = -s * 0.85;                                       // arms swing opposite the legs
        limb(shoulder, a, upper, a + 1.5, fore);
      }
      ctx.beginPath(); ctx.moveTo(...hip); ctx.lineTo(...shoulder); ctx.stroke();
      ctx.beginPath(); ctx.arc(shoulder[0] + h * 0.05, shoulder[1] - h * 0.11, h * 0.085, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function finishLine(x, ground, h, alpha) {
      if (alpha <= 0 || x > W + 40) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sq = Math.max(7, h * 0.05), top = ground - h, cols = 2;
      for (let row = 0; row * sq < h; row++)
        for (let col = 0; col < cols; col++) {
          ctx.fillStyle = (row + col) % 2 ? '#fff' : INK;
          ctx.fillRect(x + col * sq, top + row * sq, sq, Math.min(sq, h - row * sq));
        }
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.strokeRect(x, top, sq * cols, h);
      ctx.translate(x + sq, top - 14); ctx.rotate(-0.06);
      ctx.fillStyle = INK; ctx.textAlign = 'center';
      ctx.font = `600 ${Math.round(clamp(h * 0.12, 18, 28))}px Caveat, 'Bradley Hand', cursive`;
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

      // the track
      if (runA > 0) {
        ctx.save(); ctx.globalAlpha = runA * 0.35; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, ground + 2); ctx.lineTo(W, ground + 2); ctx.stroke(); ctx.restore();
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
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(p.rot + T * p.spin + crash * p.spin * 3);
        // the blue circle shrinks away as its new shape and color grow in
        if (m < 1) { ctx.fillStyle = BLUE; ctx.globalAlpha = alpha * (1 - m); shape('circle', size * (1 - m * 0.5)); }
        if (m > 0) { ctx.fillStyle = ctx.strokeStyle = p.color; ctx.globalAlpha = alpha * m; shape(p.shape, size * (0.5 + m * 0.5)); }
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
