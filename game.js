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

