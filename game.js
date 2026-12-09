(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const W = 1100;
  const H = 660;

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let playScale = 1;
  let playOffX = 0;
  let playOffY = 0;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    playScale = Math.min(viewW / W, viewH / H);
    playOffX = (viewW - W * playScale) * 0.5;
    playOffY = (viewH - H * playScale) * 0.5;
  }
  window.addEventListener('resize', resizeCanvas);

  // --- Audio (Procedural Web Audio API) ---
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
      const c = this.ensure();
      if (!c) return;
      try {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, c.currentTime);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
        }
        gain.gain.setValueAtTime(vol, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start();
        osc.stop(c.currentTime + dur);
      } catch (_) {}
    },
    playToggle(polarity) {
      this.tone(polarity === 1 ? 520 : 390, 0.09, 'triangle', 0.07, polarity === 1 ? 660 : 310);
    },
    playExactMatch() {
      this.tone(587.33, 0.12, 'sine', 0.09);
      setTimeout(() => this.tone(880, 0.18, 'sine', 0.08), 55);
    },
    playMismatch() {
      this.tone(240, 0.14, 'sawtooth', 0.05, 160);
    },
    playAnodeHit() {
      this.tone(150, 0.28, 'sawtooth', 0.11, 55);
    },
    playCollect() {
      this.tone(659.25, 0.1, 'sine', 0.08);
      setTimeout(() => this.tone(987.77, 0.18, 'triangle', 0.08), 60);
    },
    playWin() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.25, 'triangle', 0.09), i * 85);
      });
    },
    playLose() {
      [330, 277.18, 220].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.24, 'sawtooth', 0.07), i * 110);
      });
    }
  };

  // --- Nature Sunset Grassland Scenery (normalized 0..1 across full viewport) ---
  const grassBlades = Array.from({ length: 220 }, (_, i) => {
    const nx = (i / 220) + (Math.random() - 0.5) * 0.012;
    const ny = 0.98 - Math.random() * 0.14;
    return {
      nx,
      ny,
      height: 24 + Math.random() * 48,
      lean: (Math.random() - 0.5) * 12,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 1.1,
      hue: 95 + Math.random() * 35,
      light: 18 + Math.random() * 18,
      hasSeed: Math.random() < 0.16
    };
  }).sort((a, b) => a.ny - b.ny);

  const fireflies = Array.from({ length: 40 }, () => ({
    nx: Math.random(),
    ny: 0.4 + Math.random() * 0.58,
    vx: (Math.random() - 0.5) * 0.016,
    vy: -0.008 - Math.random() * 0.018,
    r: 1.5 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2
  }));

  const clouds = [
    { nx: 0.16, ny: 0.18, w: 240, h: 28, speed: 0.004 },
    { nx: 0.50, ny: 0.14, w: 290, h: 32, speed: 0.003 },
    { nx: 0.82, ny: 0.22, w: 210, h: 24, speed: 0.005 }
  ];

  // --- Level Definitions ---
  function createLevels() {
    return [
      {
        id: 1,
        name: 'LEVEL 1: CALM MEADOW LAB',
        subtitle: 'Guided Starter Stage • Easy',
        moveBudget: 10,
        targetTotal: 5,
        maxIntegrity: 4,
        timeLimit: null,
        ionSpeed: 90,
        spawnInterval: 3.2,
        ionQueue: [1, 1, 1, -1, -1, 1, -1, 1, -1, 1],
        isSplit: false,
        paths: {
          main: [
            { x: 95, y: 340 },
            { x: 250, y: 340 },
            { x: 370, y: 215 },
            { x: 550, y: 215 },
            { x: 675, y: 425 },
            { x: 845, y: 425 },
            { x: 995, y: 335 }
          ]
        },
        quadrupoles: [
          { id: 1, label: 'Q1', path: 'main', x: 235, y: 340, polarity: 1, initial: 1 },
          { id: 2, label: 'Q2', path: 'main', x: 520, y: 215, polarity: 1, initial: 1 },
          { id: 3, label: 'Q3', path: 'main', x: 660, y: 400, polarity: 1, initial: 1 },
          { id: 4, label: 'Q4', path: 'main', x: 830, y: 425, polarity: 1, initial: 1 }
        ],
        anodes: [
          { x: 345, y: 155, r: 19, heat: 0.2 },
          { x: 635, y: 268, r: 19, heat: 0.2 },
          { x: 750, y: 482, r: 19, heat: 0.2 },
          { x: 925, y: 446, r: 19, heat: 0.2 }
        ],
        collectors: [
          { id: 'main', label: 'MAIN COLLECTOR', x: 995, y: 335, polarity: 0, target: 5 }
        ]
      },
      {
        id: 2,
        name: 'LEVEL 2: SPLIT-LANE REACTOR',
        subtitle: 'Dual-Target • Gentle Timing',
        moveBudget: 12,
        targetTotal: 6,
        maxIntegrity: 4,
        timeLimit: 75,
        ionSpeed: 115,
        spawnInterval: 2.8,
        ionQueue: [1, 1, -1, -1, 1, -1, 1, -1, 1, -1, 1, -1],
        isSplit: true,
        paths: {
          entry: [
            { x: 88, y: 340 },
            { x: 255, y: 340 },
            { x: 395, y: 340 }
          ],
          upper: [
            { x: 395, y: 340 },
            { x: 515, y: 205 },
            { x: 695, y: 205 },
            { x: 830, y: 155 },
            { x: 995, y: 185 }
          ],
          lower: [
            { x: 395, y: 340 },
            { x: 515, y: 475 },
            { x: 695, y: 475 },
            { x: 830, y: 525 },
            { x: 995, y: 495 }
          ]
        },
        quadrupoles: [
          { id: 1, label: 'Q1', path: 'entry', x: 235, y: 340, polarity: 1, initial: 1 },
          { id: 2, label: 'Q2 SPLIT', path: 'entry', isSplitter: true, x: 395, y: 340, polarity: 1, initial: 1 },
          { id: 3, label: 'Q3', path: 'upper', x: 575, y: 205, polarity: 1, initial: 1 },
          { id: 4, label: 'Q4', path: 'upper', x: 785, y: 172, polarity: -1, initial: -1 },
          { id: 5, label: 'Q5', path: 'lower', x: 575, y: 475, polarity: -1, initial: -1 },
          { id: 6, label: 'Q6', path: 'lower', x: 785, y: 508, polarity: 1, initial: 1 }
        ],
        anodes: [
          { x: 495, y: 145, r: 19, heat: 0.25 },
          { x: 705, y: 262, r: 19, heat: 0.25 },
          { x: 875, y: 112, r: 18, heat: 0.25 },
          { x: 495, y: 535, r: 19, heat: 0.25 },
          { x: 705, y: 418, r: 19, heat: 0.25 },
          { x: 875, y: 568, r: 18, heat: 0.25 }
        ],
        collectors: [
          { id: 'upper', label: '+ UPPER', x: 995, y: 185, polarity: 1, target: 3 },
          { id: 'lower', label: '- LOWER', x: 995, y: 495, polarity: -1, target: 3 }
        ]
      }
    ];
  }

  // --- Polyline Geometry Helpers ---
  function buildPathMetrics(points) {
    const segs = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      segs.push({ a, b, dx, dy, len, start: total, end: total + len, nx: -dy / len, ny: dx / len });
      total += len;
    }
    return { points, segs, total };
  }

  function samplePath(metric, dist, offset = 0) {
    const d = Math.max(0, Math.min(dist, metric.total));
    for (const s of metric.segs) {
      if (d <= s.end || s === metric.segs[metric.segs.length - 1]) {
        const t = (d - s.start) / s.len;
        const cx = s.a.x + s.dx * t;
        const cy = s.a.y + s.dy * t;
        return {
          x: cx + s.nx * offset,
          y: cy + s.ny * offset,
          tx: s.dx / s.len,
          ty: s.dy / s.len,
          nx: s.nx,
          ny: s.ny
        };
      }
    }
    const last = metric.points[metric.points.length - 1];
    return { x: last.x, y: last.y, tx: 1, ty: 0, nx: 0, ny: 1 };
  }

  // --- Game State ---
  const state = {
    levelIndex: 0,
    levels: createLevels(),
    status: 'playing', // 'playing' | 'won' | 'lost'
    loseReason: '',
    movesLeft: 7,
    movesRefunded: 0,
    exactMatches: 0,
    integrity: 3,
    timeLeft: null,
    spawnTimer: 0.6,
    queueIndex: 0,
    selectedQuadIdx: 0,
    hoverQuadIdx: -1,
    ions: [],
    particles: [],
    floatingTexts: [],
    collectedCounts: { main: 0, upper: 0, lower: 0 },
    shake: 0,
    refundFlash: 0,
    time: 0,
    buttons: []
  };

  let pathMetrics = {};

  function loadLevel(idx) {
    state.levels = createLevels();
    state.levelIndex = idx;
    const lv = state.levels[idx];
    state.status = 'playing';
    state.loseReason = '';
    state.movesLeft = lv.moveBudget;
    state.movesRefunded = 0;
    state.exactMatches = 0;
    state.integrity = lv.maxIntegrity;
    state.timeLeft = lv.timeLimit;
    state.spawnTimer = 0.55;
    state.queueIndex = 0;
    state.selectedQuadIdx = 0;
    state.ions = [];
    state.particles = [];
    state.floatingTexts = [];
    state.collectedCounts = { main: 0, upper: 0, lower: 0 };
    state.shake = 0;
    state.refundFlash = 0;

    pathMetrics = {};
    for (const [k, pts] of Object.entries(lv.paths)) {
      pathMetrics[k] = buildPathMetrics(pts);
    }
  }

  function currentLevel() {
    return state.levels[state.levelIndex];
  }

  function spawnParticles(x, y, color, count = 14, speed = 90) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 3.5,
        color
      });
    }
  }

  function addFloatingText(x, y, text, color = '#7ef7b4') {
    state.floatingTexts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  function spawnIon() {
    const lv = currentLevel();
    const polarity = lv.ionQueue[state.queueIndex % lv.ionQueue.length];
    state.queueIndex++;
    const startPath = lv.isSplit ? 'entry' : 'main';
    state.ions.push({
      id: Math.random(),
      polarity, // +1 (Cyan) or -1 (Amber)
      pathKey: startPath,
      dist: 0,
      offset: 0,
      targetOffset: 0,
      r: 10,
      passedQuads: new Set(),
      trail: [],
      alive: true
    });
  }

  function toggleQuadrupole(qIdx) {
    if (state.status !== 'playing') return;
    const lv = currentLevel();
    const q = lv.quadrupoles[qIdx];
    if (!q) return;

    if (state.movesLeft <= 0) {
      addFloatingText(q.x, q.y - 34, 'NO MOVES LEFT!', '#ff7676');
      audio.playMismatch();
      return;
    }

    q.polarity = q.polarity === 1 ? -1 : 1;
    q.pulse = 1;
    state.movesLeft -= 1;
    state.selectedQuadIdx = qIdx;
    audio.playToggle(q.polarity);
    spawnParticles(q.x, q.y, q.polarity === 1 ? '#5ef2ff' : '#ffb84d', 10, 65);
  }

  function checkWinCondition() {
    const lv = currentLevel();
    if (!lv.isSplit) {
      if (state.collectedCounts.main >= lv.targetTotal) {
        state.status = 'won';
        audio.playWin();
      }
    } else {
      const up = state.collectedCounts.upper;
      const lo = state.collectedCounts.lower;
      if (up >= lv.collectors[0].target && lo >= lv.collectors[1].target) {
        state.status = 'won';
        audio.playWin();
      }
    }
  }

  function triggerLoss(reason) {
    if (state.status !== 'playing') return;
    state.status = 'lost';
    state.loseReason = reason;
    audio.playLose();
  }

  // --- Update Loop ---
  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.refundFlash > 0) state.refundFlash = Math.max(0, state.refundFlash - dt * 2.2);

    // Update fireflies & clouds continuously for serene atmosphere
    for (const c of clouds) {
      c.nx += c.speed * dt;
      if (c.nx > 1.18) c.nx = -0.18;
    }
    for (const f of fireflies) {
      f.nx += f.vx * dt + Math.sin(state.time * 1.5 + f.phase) * 0.008 * dt;
      f.ny += f.vy * dt;
      if (f.ny < 0.36) {
        f.ny = 0.98;
        f.nx = Math.random();
      }
      if (f.nx < 0) f.nx = 1;
      if (f.nx > 1) f.nx = 0;
    }

    // Update particles & floating texts
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    const lv = currentLevel();
    for (const q of lv.quadrupoles) {
      if (q.pulse > 0) q.pulse = Math.max(0, q.pulse - dt * 3);
    }
    for (const a of lv.anodes) {
      a.heat = Math.max(lv.id === 1 ? 0.22 : 0.32, a.heat - dt * 0.25);
    }

    if (state.status !== 'playing') return;

    // Timer in Level 2
    if (state.timeLeft !== null) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        triggerLoss('Thermal stability timer expired!');
        return;
      }
    }

    // Spawn ions
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnIon();
      state.spawnTimer = lv.spawnInterval;
    }

    // Move & collide ions
    for (let i = state.ions.length - 1; i >= 0; i--) {
      const ion = state.ions[i];
      if (!ion.alive) {
        state.ions.splice(i, 1);
        continue;
      }

      const metric = pathMetrics[ion.pathKey];
      ion.dist += lv.ionSpeed * dt;
      ion.offset += (ion.targetOffset - ion.offset) * Math.min(1, dt * 6.5);

      const pos = samplePath(metric, ion.dist, ion.offset);
      ion.x = pos.x;
      ion.y = pos.y;
      ion.trail.push({ x: ion.x, y: ion.y });
      if (ion.trail.length > 14) ion.trail.shift();

      // Check quadrupole interactions
      for (const q of lv.quadrupoles) {
        if (q.path !== ion.pathKey || ion.passedQuads.has(q.id)) continue;
        const d = Math.hypot(ion.x - q.x, ion.y - q.y);
        if (d < 34) {
          ion.passedQuads.add(q.id);
          if (q.polarity === ion.polarity) {
            // Exact Match!
            ion.targetOffset = 0;
            state.movesLeft += 1;
            state.movesRefunded += 1;
            state.exactMatches += 1;
            state.refundFlash = 1;
            audio.playExactMatch();
            addFloatingText(q.x, q.y - 42, 'EXACT MATCH! +1 MOVE', '#7ef7b4');
            spawnParticles(q.x, q.y, '#7ef7b4', 16, 110);
          } else {
            // Off-phase deflection toward overheating anodes
            ion.targetOffset = (ion.polarity === 1 ? -1 : 1) * 38;
            audio.playMismatch();
            addFloatingText(q.x, q.y - 40, 'DEFLECTED!', '#ff9b6a');
            spawnParticles(q.x, q.y, '#ff7744', 10, 75);
          }
        }
      }

      // Check Overheating Glass Anode collisions (Sprite circle collision)
      for (const a of lv.anodes) {
        const d = Math.hypot(ion.x - a.x, ion.y - a.y);
        if (d < ion.r + a.r + 3) {
          a.heat = 1;
          ion.alive = false;
          state.integrity -= 1;
          state.shake = 10;
          audio.playAnodeHit();
          spawnParticles(ion.x, ion.y, '#ff4d36', 24, 150);
          addFloatingText(a.x, a.y - 26, 'ANODE OVERHEAT!', '#ff5a47');
          if (state.integrity <= 0) {
            triggerLoss('Glass anodes overheated!');
          }
          break;
        }
      }
      if (!ion.alive) {
        state.ions.splice(i, 1);
        continue;
      }

      // Check end of current path segment
      if (ion.dist >= metric.total) {
        if (lv.isSplit && ion.pathKey === 'entry') {
          const splitter = lv.quadrupoles.find(q => q.isSplitter);
          ion.pathKey = splitter.polarity === 1 ? 'upper' : 'lower';
          ion.dist = 4;
          ion.trail = [];
        } else {
          // Reached collector
          const col = lv.collectors.find(c => c.id === ion.pathKey);
          if (col) {
            const validPolarity = col.polarity === 0 || col.polarity === ion.polarity;
            if (validPolarity) {
              state.collectedCounts[col.id] += 1;
              audio.playCollect();
              addFloatingText(col.x - 45, col.y - 32, 'FOCUSED!', '#8cf7ff');
              spawnParticles(col.x, col.y, ion.polarity === 1 ? '#5ef2ff' : '#ffb84d', 18, 115);
              checkWinCondition();
            } else {
              audio.playMismatch();
              addFloatingText(col.x - 55, col.y - 32, 'WRONG LANE!', '#ff7676');
              spawnParticles(col.x, col.y, '#ff5a47', 12, 85);
            }
          }
          state.ions.splice(i, 1);
        }
      }
    }

    // Check if out of moves with no ions able to refund
    if (state.status === 'playing' && state.movesLeft <= 0 && state.ions.length === 0) {
      triggerLoss('Out of moves!');
    }
  }

  // --- Rendering ---
  function drawSunsetGrassland() {
    // 1. Sunset Sky Gradient across full viewport
    const sky = ctx.createLinearGradient(0, 0, 0, viewH * 0.78);
    sky.addColorStop(0.0, '#181433');
    sky.addColorStop(0.26, '#4f2752');
    sky.addColorStop(0.52, '#ad4553');
    sky.addColorStop(0.76, '#e87c45');
    sky.addColorStop(1.0, '#ffd47d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Setting Sun & Atmospheric Glow
    const sunX = viewW * 0.56;
    const sunY = viewH * 0.63;
    const sunR = Math.min(viewW, viewH) * 0.082;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.25, sunX, sunY, sunR * 5);
    sunGlow.addColorStop(0, 'rgba(255, 246, 196, 0.95)');
    sunGlow.addColorStop(0.22, 'rgba(255, 198, 102, 0.65)');
    sunGlow.addColorStop(0.55, 'rgba(244, 114, 72, 0.22)');
    sunGlow.addColorStop(1, 'rgba(244, 114, 72, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();

    // 3. Soft Sunset Clouds
    for (const c of clouds) {
      const cx = c.nx * viewW;
      const cy = c.ny * viewH;
      const grad = ctx.createLinearGradient(cx, cy, cx, cy + c.h);
      grad.addColorStop(0, 'rgba(255, 198, 148, 0.32)');
      grad.addColorStop(1, 'rgba(145, 58, 86, 0.12)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - c.w * 0.25, cy + 4, c.w * 0.3, c.h * 0.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + c.w * 0.24, cy + 5, c.w * 0.28, c.h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Distant Rolling Hills (layered silhouettes)
    ctx.fillStyle = '#5a2b3f';
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.72);
    for (let x = 0; x <= viewW + 40; x += 40) {
      const y = viewH * 0.68 - Math.sin(x * 0.0045 + 0.5) * 28 - Math.cos(x * 0.011) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, viewH);
    ctx.lineTo(0, viewH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38242e';
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.76);
    for (let x = 0; x <= viewW + 35; x += 35) {
      const y = viewH * 0.74 - Math.sin(x * 0.006 + 2.1) * 22 - Math.cos(x * 0.014) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, viewH);
    ctx.lineTo(0, viewH);
    ctx.closePath();
    ctx.fill();

    // 5. Lush Grassland Meadow Slope
    const meadow = ctx.createLinearGradient(0, viewH * 0.74, 0, viewH);
    meadow.addColorStop(0, '#364d27');
    meadow.addColorStop(0.45, '#243a1c');
    meadow.addColorStop(1, '#12210e');
    ctx.fillStyle = meadow;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.79);
    for (let x = 0; x <= viewW + 30; x += 30) {
      const y = viewH * 0.78 + Math.sin(x * 0.007) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, viewH);
    ctx.lineTo(0, viewH);
    ctx.closePath();
    ctx.fill();

    // 6. Swaying Grass Blades & Golden Seedheads
    for (const b of grassBlades) {
      const bx = b.nx * viewW;
      const by = b.ny * viewH;
      const sway = Math.sin(state.time * b.speed + b.phase) * 7 + b.lean;
      ctx.strokeStyle = `hsl(${b.hue}, 42%, ${b.light}%)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway * 0.4, by - b.height * 0.55, bx + sway, by - b.height);
      ctx.stroke();

      if (b.hasSeed) {
        ctx.fillStyle = 'rgba(255, 212, 118, 0.72)';
        ctx.beginPath();
        ctx.arc(bx + sway, by - b.height, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. Drifting Fireflies / Evening Pollen
    for (const f of fireflies) {
      const alpha = 0.35 + 0.55 * Math.sin(state.time * 3 + f.phase);
      ctx.fillStyle = `rgba(255, 224, 130, ${alpha})`;
      ctx.beginPath();
      ctx.arc(f.nx * viewW, f.ny * viewH, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVacuumTube(points) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Brass mounting shadows
    ctx.strokeStyle = 'rgba(20, 10, 18, 0.52)';
    ctx.lineWidth = 54;
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y + 4) : ctx.lineTo(p.x, p.y + 4)));
    ctx.stroke();

    // Outer glass casing
    ctx.strokeStyle = 'rgba(180, 225, 255, 0.24)';
    ctx.lineWidth = 46;
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Inner vacuum dark channel
    ctx.strokeStyle = 'rgba(16, 22, 38, 0.78)';
    ctx.lineWidth = 34;
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Specular glass highlight
    ctx.strokeStyle = 'rgba(255, 240, 215, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y - 12) : ctx.lineTo(p.x, p.y - 12)));
    ctx.stroke();

    // Center guide dashed line
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -state.time * 24;
    ctx.strokeStyle = 'rgba(255, 210, 145, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  }

  function drawEmitter(x, y, nextPolarity) {
    ctx.save();
    // Brass housing
    ctx.fillStyle = '#3b2b27';
    ctx.strokeStyle = '#d99a5b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 34, 56, 68, 12);
    ctx.fill();
    ctx.stroke();

    // Next ion preview glow
    const col = nextPolarity === 1 ? '#5ef2ff' : '#ffb84d';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x - 8, y, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#141622';
    ctx.font = 'bold 14px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nextPolarity === 1 ? '+' : '-', x - 8, y + 1);

    ctx.fillStyle = '#ffe6c2';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.fillText('NEXT', x - 8, y - 22);
    ctx.restore();
  }

  function drawCollector(c, count) {
    ctx.save();
    const col = c.polarity === 1 ? '#5ef2ff' : c.polarity === -1 ? '#ffb84d' : '#7ef7b4';
    const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 44);
    glow.addColorStop(0, col + '88');
    glow.addColorStop(1, col + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${count}/${c.target}`, c.x, c.y);

    ctx.fillStyle = col;
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.fillText(c.label, c.x - 6, c.y - 38);
    ctx.restore();
  }

  function drawAnodes(anodes) {
    for (const a of anodes) {
      ctx.save();
      const heat = a.heat;
      const pulse = 0.5 + 0.5 * Math.sin(state.time * (4 + heat * 8));
      const glowR = a.r + 14 + pulse * 6;
      const grad = ctx.createRadialGradient(a.x, a.y, 4, a.x, a.y, glowR);
      grad.addColorStop(0, `rgba(255, 95, 50, ${0.45 + heat * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(a.x, a.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Glass bulb
      ctx.fillStyle = `rgba(${170 + Math.floor(heat * 85)}, ${55 + Math.floor((1 - heat) * 40)}, 42, 0.88)`;
      ctx.strokeStyle = '#ffbfa3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing inner anode ring & core
      ctx.strokeStyle = '#fff0b3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawQuadrupoles(quads) {
    quads.forEach((q, idx) => {
      ctx.save();
      const isSelected = idx === state.selectedQuadIdx;
      const isHover = idx === state.hoverQuadIdx;
      const col = q.polarity === 1 ? '#5ef2ff' : '#ffb84d';
      const tungsten = '#ffaa3b';

      // Field aura
      const auraR = 40 + (q.pulse || 0) * 14;
      const aura = ctx.createRadialGradient(q.x, q.y, 6, q.x, q.y, auraR);
      aura.addColorStop(0, col + '44');
      aura.addColorStop(1, col + '00');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(q.x, q.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Selection ring
      if (isSelected || isHover) {
        ctx.strokeStyle = isHover ? '#ffffff' : 'rgba(255, 232, 168, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(q.x, q.y, 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4 Tungsten-Glow Poles around the tube node
      const poleAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      for (let p = 0; p < 4; p++) {
        const ang = poleAngles[p];
        const px = q.x + Math.cos(ang) * 23;
        const py = q.y + Math.sin(ang) * 23;

        // Tungsten glow halo
        const tg = ctx.createRadialGradient(px, py, 1, px, py, 13);
        tg.addColorStop(0, '#fff7d6');
        tg.addColorStop(0.45, tungsten);
        tg.addColorStop(1, 'rgba(255, 140, 20, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();

        // Pole cap
        ctx.fillStyle = p % 2 === (q.polarity === 1 ? 0 : 1) ? col : '#ffcf70';
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center polarity badge
      ctx.fillStyle = 'rgba(18, 22, 36, 0.9)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.font = 'bold 16px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(q.polarity === 1 ? '+' : '-', q.x, q.y + 1);

      // Label & keybind
      ctx.fillStyle = '#ffe9cc';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      const sub = q.isSplitter ? (q.polarity === 1 ? '↗ UPPER' : '↘ LOWER') : `[${q.id}] ${q.label}`;
      ctx.fillText(sub, q.x, q.y + 42);
      ctx.restore();
    });
  }

  function drawIons() {
    for (const ion of state.ions) {
      const col = ion.polarity === 1 ? '#5ef2ff' : '#ffb84d';

      // Trail
      for (let i = 0; i < ion.trail.length; i++) {
        const t = ion.trail[i];
        const alpha = (i / ion.trail.length) * 0.45;
        ctx.fillStyle = ion.polarity === 1 ? `rgba(94, 242, 255, ${alpha})` : `rgba(255, 184, 77, ${alpha})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, ion.r * (0.35 + (i / ion.trail.length) * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }

      // Ion core
      const glow = ctx.createRadialGradient(ion.x, ion.y, 2, ion.x, ion.y, 20);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.4, col);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ion.x, ion.y, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ion.x, ion.y, ion.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#121520';
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ion.polarity === 1 ? '+' : '-', ion.x, ion.y + 1);
    }
  }

  function drawHUD() {
    const lv = currentLevel();
    state.buttons = [];

    // Top HUD bar
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 28, 0.72)';
    ctx.strokeStyle = 'rgba(255, 206, 140, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 12, W - 32, 56, 12);
    ctx.fill();
    ctx.stroke();

    // Level title
    ctx.fillStyle = '#ffd79b';
    ctx.font = 'bold 14px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lv.name, 32, 34);
    ctx.fillStyle = 'rgba(255, 232, 204, 0.72)';
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.fillText(lv.subtitle, 32, 52);

    // Moves Left
    const moveCol = state.refundFlash > 0 ? '#7ef7b4' : state.movesLeft <= 2 ? '#ff7676' : '#ffe4b5';
    ctx.fillStyle = moveCol;
    ctx.font = 'bold 15px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`MOVES: ${state.movesLeft}`, 335, 43);

    // Target Focused
    ctx.fillStyle = '#8cf7ff';
    const focusText = lv.isSplit
      ? `UPPER +: ${state.collectedCounts.upper}/3  |  LOWER -: ${state.collectedCounts.lower}/3`
      : `FOCUSED: ${state.collectedCounts.main} / ${lv.targetTotal}`;
    ctx.fillText(focusText, 535, 43);

    // Anode Integrity
    ctx.fillStyle = state.integrity <= 1 ? '#ff6959' : '#ffb88c';
    ctx.fillText(`SHIELD: ${'●'.repeat(state.integrity)}${'○'.repeat(lv.maxIntegrity - state.integrity)}`, 765, 43);

    // Timer (Level 2)
    if (state.timeLeft !== null) {
      ctx.fillStyle = state.timeLeft <= 10 ? '#ff6959' : '#ffd79b';
      ctx.fillText(`⏱ ${state.timeLeft.toFixed(1)}s`, 915, 43);
    }

    // Restart Button
    const rBtn = { x: W - 110, y: 22, w: 42, h: 36, action: 'restart' };
    const mBtn = { x: W - 62, y: 22, w: 38, h: 36, action: 'mute' };
    state.buttons.push(rBtn, mBtn);

    [rBtn, mBtn].forEach((b, i) => {
      ctx.fillStyle = 'rgba(255, 210, 150, 0.14)';
      ctx.strokeStyle = 'rgba(255, 210, 150, 0.35)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe4bd';
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.fillText(i === 0 ? '↻ R' : (audio.muted ? '🔇' : '🔊'), b.x + b.w / 2, b.y + 23);
    });

    // Level 1 Guided Hint Banner
    if (lv.id === 1 && state.status === 'playing') {
      ctx.fillStyle = 'rgba(20, 16, 30, 0.66)';
      ctx.beginPath();
      ctx.roundRect(205, 76, 690, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9c6';
      ctx.font = '12.5px Segoe UI, sans-serif';
      ctx.fillText(
        'GUIDE: Match Quadrupole (+/-) to each incoming Ion (+/-) for an Exact Match (+1 Move Refund) and avoid red Glass Anodes!',
        W / 2, 95
      );
    }

    // Bottom Controls Bar
    ctx.fillStyle = 'rgba(16, 12, 22, 0.65)';
    ctx.beginPath();
    ctx.roundRect(230, H - 38, 640, 26, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 232, 200, 0.82)';
    ctx.font = '12px Segoe UI, sans-serif';
    ctx.fillText(
      'Click Quadrupole or Press [1–6]  •  [←/→] Select + [Space] Alternate  •  [R] Instant Restart',
      W / 2, H - 21
    );

    ctx.restore();
  }

  function drawOverlay() {
    if (state.status === 'playing') return;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 20, 0.72)';
    ctx.fillRect(0, 0, W, H);

    const cardW = 460;
    const cardH = 265;
    const cx = (W - cardW) / 2;
    const cy = (H - cardH) / 2;

    ctx.fillStyle = 'rgba(28, 20, 40, 0.94)';
    ctx.strokeStyle = state.status === 'won' ? '#7ef7b4' : '#ff7676';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.status === 'won' ? '#7ef7b4' : '#ff7676';
    ctx.font = 'bold 26px Segoe UI, sans-serif';
    const title = state.status === 'won'
      ? (state.levelIndex === 0 ? 'STAGE 1 COMPLETE!' : 'ALL LABS STABILIZED!')
      : 'CONTAINMENT LOST';
    ctx.fillText(title, W / 2, cy + 52);

    ctx.fillStyle = '#ffe9cc';
    ctx.font = '15px Segoe UI, sans-serif';
    const sub = state.status === 'won'
      ? `Exact Matches: ${state.exactMatches}   •   Moves Refunded: +${state.movesRefunded}`
      : state.loseReason;
    ctx.fillText(sub, W / 2, cy + 96);

    ctx.fillStyle = 'rgba(255, 224, 184, 0.75)';
    ctx.font = '13px Segoe UI, sans-serif';
    ctx.fillText(`Moves Remaining: ${state.movesLeft}   •   Anode Shield: ${state.integrity}`, W / 2, cy + 126);

    // Buttons
    const btnPrimary = { x: W / 2 - 155, y: cy + 168, w: 145, h: 44, action: state.status === 'won' && state.levelIndex === 0 ? 'next' : 'restart' };
    const btnSecondary = { x: W / 2 + 10, y: cy + 168, w: 145, h: 44, action: 'restart' };
    state.buttons.push(btnPrimary);
    if (state.status === 'won' && state.levelIndex === 0) state.buttons.push(btnSecondary);
    else btnPrimary.x = W / 2 - 75;

    const drawBtn = (b, label, accent) => {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.fillStyle = '#14101d';
      ctx.font = 'bold 14px Segoe UI, sans-serif';
      ctx.fillText(label, b.x + b.w / 2, b.y + 27);
    };

    if (state.status === 'won' && state.levelIndex === 0) {
      drawBtn(btnPrimary, 'NEXT LEVEL →', '#7ef7b4');
      drawBtn(btnSecondary, 'REPLAY (R)', '#ffd07b');
    } else {
      drawBtn(btnPrimary, state.status === 'won' ? 'PLAY AGAIN (R)' : 'TRY AGAIN (R)', '#ffd07b');
    }

    ctx.restore();
  }

  function render() {
    drawSunsetGrassland();

    ctx.save();
    ctx.translate(playOffX, playOffY);
    ctx.scale(playScale, playScale);
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    const lv = currentLevel();
    for (const pts of Object.values(lv.paths)) {
      drawVacuumTube(pts);
    }

    const nextPol = lv.ionQueue[state.queueIndex % lv.ionQueue.length];
    const startPt = Object.values(lv.paths)[0][0];
    drawEmitter(startPt.x, startPt.y, nextPol);

    for (const col of lv.collectors) {
      drawCollector(col, state.collectedCounts[col.id]);
    }

    drawAnodes(lv.anodes);
    drawQuadrupoles(lv.quadrupoles);
    drawIons();

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    drawHUD();
    drawOverlay();
    ctx.restore();
  }

  // --- Input Handling ---
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    return {
      x: (sx - playOffX) / playScale,
      y: (sy - playOffY) / playScale
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = getCanvasCoords(e);
    const lv = currentLevel();
    state.hoverQuadIdx = lv.quadrupoles.findIndex(q => Math.hypot(x - q.x, y - q.y) < 38);
  });

  canvas.addEventListener('click', (e) => {
    const { x, y } = getCanvasCoords(e);
    for (const b of state.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.action === 'restart') loadLevel(state.levelIndex);
        else if (b.action === 'next') loadLevel(1);
        else if (b.action === 'mute') audio.muted = !audio.muted;
        return;
      }
    }
    const lv = currentLevel();
    const qIdx = lv.quadrupoles.findIndex(q => Math.hypot(x - q.x, y - q.y) < 40);
    if (qIdx !== -1) toggleQuadrupole(qIdx);
  });

  window.addEventListener('keydown', (e) => {
    const lv = currentLevel();
    if (e.key === 'r' || e.key === 'R') {
      loadLevel(state.levelIndex);
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      audio.muted = !audio.muted;
      return;
    }
    if (e.key >= '1' && e.key <= '6') {
      const idx = parseInt(e.key, 10) - 1;
      if (idx < lv.quadrupoles.length) toggleQuadrupole(idx);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      state.selectedQuadIdx = (state.selectedQuadIdx + 1) % lv.quadrupoles.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      state.selectedQuadIdx = (state.selectedQuadIdx - 1 + lv.quadrupoles.length) % lv.quadrupoles.length;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (state.status === 'won' && state.levelIndex === 0) loadLevel(1);
      else if (state.status !== 'playing') loadLevel(state.levelIndex);
      else toggleQuadrupole(state.selectedQuadIdx);
    }
  });

  // --- Main Loop ---
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resizeCanvas();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
