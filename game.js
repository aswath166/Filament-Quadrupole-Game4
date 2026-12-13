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

