import './style.css';

const params = new URLSearchParams(location.search);
const baselineMode = params.get('baseline') === '1';
const forceError = params.get('forceError') === '1';
const stage = document.querySelector('.tv-stage');
const canvas = document.querySelector('#vortex');
const hud = document.querySelector('#hud');
const ghost = document.querySelector('#ghost');
const resetButton = document.querySelector('#resetButton');
const errorPanel = document.querySelector('#error');

if (baselineMode) {
  stage.classList.add('tv-baseline');
  hud.hidden = true;
  ghost.hidden = true;
}

class Utils {
  static random() { return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32; }
  static smoothStep(x, edge1, edge2) {
    x = Math.max(0, Math.min(1, (x - edge1) / (edge2 - edge1)));
    return x * x * (3 - 2 * x);
  }
}

class TiledSwirl {
  constructor(target) {
    this.density = 32;
    this.edge = .1;
    this.ripple = 5;
    this.speed = .03;
    this.tightness = 3;
    this.palette = ['', 'hsl(343, 90%, 50%)', 'hsl(43, 90%, 50%)', 'hsl(223, 90%, 50%)'];
    this.rows = 0;
    this.cols = 0;
    this.size = 0;
    this.time = 0;
    this.distanceMax = 0;
    this.isDark = false;
    this.colors = [];
    this.canvas = target;
    this.ctx = target.getContext('2d');
    this.themeQuery = matchMedia('(prefers-color-scheme: dark)');
    this.centerX = innerWidth / 2;
    this.centerY = innerHeight / 2;
    this.centerTargetX = this.centerX;
    this.centerTargetY = this.centerY;
    this.pressure = 0;
    this.pressureTarget = 0;
    this.releaseStarted = -1;
    this.release = 0;
    this.active = false;
    this.activePointer = null;
    this.pressStarted = 0;
    this.userHasActed = false;
    this.ghostState = 'waiting';
    this.ghostStarted = 0;
    this.ghostSample = -1;
    this.started = performance.now();
    this.lastFrame = this.started;
    this.canvasResize();
    this.checkDarkTheme();
    this.colorsInit();
    if (!baselineMode) this.installControls();
    addEventListener('resize', () => this.canvasResize());
    this.themeQuery.addEventListener('change', () => this.checkDarkTheme());
    requestAnimationFrame(() => this.animate());
    requestAnimationFrame(() => stage.classList.add('tv-ready'));
  }

  get blankColor() { return baselineMode ? (this.isDark ? 'hsl(0, 0%, 100%)' : 'hsl(0, 0%, 0%)') : 'hsl(0, 0%, 96%)'; }

  canvasResize() {
    const ratio = Math.min(devicePixelRatio, 2);
    const cssWidth = innerWidth;
    const cssHeight = baselineMode ? innerWidth : innerHeight;
    this.canvas.width = cssWidth * ratio;
    this.canvas.height = cssHeight * ratio;
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.size = Math.min(cssWidth, cssHeight) / this.density;
    this.rows = Math.ceil(cssHeight / this.size);
    this.cols = Math.ceil(cssWidth / this.size);
    this.distanceMax = Math.hypot(cssWidth / 2, cssHeight / 2);
    if (!baselineMode && this.colors.length) this.colorsInit();
    if (!this.active) {
      this.centerX = this.centerTargetX = cssWidth / 2;
      this.centerY = this.centerTargetY = cssHeight / 2;
    }
  }

  checkDarkTheme() { this.isDark = this.themeQuery.matches; }

  colorsInit() {
    this.colors = [];
    for (let i = 0; i < this.cols; i += 1) {
      this.colors[i] = [];
      for (let j = 0; j < this.rows; j += 1) this.colors[i][j] = this.palette[Math.floor(Utils.random() * this.palette.length)];
    }
  }

  installControls() {
    stage.addEventListener('pointerdown', event => this.pointerDown(event));
    stage.addEventListener('pointermove', event => this.pointerMove(event));
    stage.addEventListener('pointerup', event => this.pointerUp(event));
    stage.addEventListener('pointercancel', event => this.pointerUp(event));
    resetButton.addEventListener('pointerdown', event => { event.stopPropagation(); this.reset(); });
    addEventListener('keydown', event => { if (event.key.toLowerCase() === 'r') this.reset(); });
  }

  pointerDown(event) {
    if (event.target === resetButton || resetButton.contains(event.target)) return;
    this.userHasActed = true;
    this.endGhost();
    this.active = true;
    this.activePointer = event.pointerId;
    this.pressStarted = performance.now();
    this.releaseStarted = -1;
    this.pressureTarget = .1;
    this.centerTargetX = event.clientX;
    this.centerTargetY = event.clientY;
    stage.setPointerCapture?.(event.pointerId);
    tone(130, .075, .012, 'square');
  }

  pointerMove(event) {
    if (!this.active || event.pointerId !== this.activePointer) return;
    this.centerTargetX = event.clientX;
    this.centerTargetY = event.clientY;
  }

  pointerUp(event) {
    if (!this.active || event.pointerId !== this.activePointer) return;
    this.active = false;
    this.activePointer = null;
    this.pressureTarget = 0;
    this.releaseStarted = performance.now();
    sweepTone();
  }

  reset() {
    this.userHasActed = true;
    this.endGhost();
    this.active = false;
    this.activePointer = null;
    this.pressureTarget = 0;
    this.releaseStarted = -1;
    this.release = 0;
    this.centerTargetX = innerWidth / 2;
    this.centerTargetY = (baselineMode ? innerWidth : innerHeight) / 2;
  }

  applyGhostSample(progress) {
    const angle = Math.PI * (.85 + progress * 1.3);
    const radius = Math.min(innerWidth, innerHeight) * .22;
    const x = innerWidth / 2 + Math.cos(angle) * radius;
    const y = innerHeight / 2 + Math.sin(angle) * radius;
    this.centerTargetX = x;
    this.centerTargetY = y;
    this.pressureTarget = Math.sin(progress * Math.PI) * .9;
    ghost.style.left = `${x}px`;
    ghost.style.top = `${y}px`;
  }

  updateGhost(now) {
    if (baselineMode || this.userHasActed || this.ghostState === 'done') return;
    if (this.ghostState === 'waiting' && now - this.started >= 900) {
      this.ghostState = 'drawing';
      this.ghostStarted = now;
      this.ghostSample = -1;
      ghost.classList.add('tv-ghost--visible');
    }
    if (this.ghostState !== 'drawing') return;
    const progress = Math.min(1, (now - this.ghostStarted) / 1100);
    const expected = Math.min(71, Math.floor(progress * 71));
    while (this.ghostSample < expected) { this.ghostSample += 1; this.applyGhostSample(this.ghostSample / 71); }
    if (progress >= 1) {
      this.ghostState = 'release';
      this.pressureTarget = 0;
      this.releaseStarted = now;
      ghost.classList.add('tv-ghost--ending');
      setTimeout(() => { ghost.hidden = true; this.ghostState = 'done'; }, 380);
    }
  }

  endGhost() {
    if (this.ghostState === 'done') return;
    this.ghostState = 'done';
    ghost.classList.add('tv-ghost--ending');
    setTimeout(() => { ghost.hidden = true; }, 340);
  }

  update(now) {
    const dt = Math.min(100, now - this.lastFrame);
    this.lastFrame = now;
    this.updateGhost(now);
    if (this.active) this.pressureTarget = Math.min(1, .1 + (now - this.pressStarted) / 650);
    const fast = 1 - Math.exp(-dt / 80);
    const follow = 1 - Math.exp(-dt / 95);
    this.pressure += (this.pressureTarget - this.pressure) * fast;
    this.centerX += (this.centerTargetX - this.centerX) * follow;
    this.centerY += (this.centerTargetY - this.centerY) * follow;
    if (this.releaseStarted >= 0) {
      const age = now - this.releaseStarted;
      this.release = age < 1900 ? Math.pow(1 - age / 1900, 2) : 0;
      if (age >= 1900) this.releaseStarted = -1;
    }
    if (!this.active && this.ghostState !== 'drawing') {
      const settle = 1 - Math.exp(-dt / 800);
      this.centerTargetX += (innerWidth / 2 - this.centerTargetX) * settle;
      this.centerTargetY += (innerHeight / 2 - this.centerTargetY) * settle;
    }
  }

  animate(now = performance.now()) {
    requestAnimationFrame(time => this.animate(time));
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.time += this.speed;
    if (!baselineMode) this.update(now);
    this.draw(now);
  }

  draw(now) {
    const centerX = baselineMode ? innerWidth / 2 : this.centerX;
    const centerY = baselineMode ? innerWidth / 2 : this.centerY;
    const tightness = this.tightness + (baselineMode ? 0 : this.pressure * 3.2);
    const ripple = this.ripple + (baselineMode ? 0 : this.pressure * 5.5);
    const age = this.releaseStarted >= 0 ? now - this.releaseStarted : 9999;
    const ringRadius = Math.min(1.35, age / 620);
    for (let i = 0; i < this.cols; i += 1) {
      for (let j = 0; j < this.rows; j += 1) {
        const x = i * this.size;
        const y = j * this.size;
        const dx = x + this.size / 2 - centerX;
        const dy = y + this.size / 2 - centerY;
        const dist = Math.hypot(dx, dy);
        const distNormalized = dist / this.distanceMax;
        const angle = Math.atan2(dy, dx);
        const rippleFactor = tightness * (1 + distNormalized * ripple);
        const ring = baselineMode ? 0 : Math.exp(-Math.abs(distNormalized - ringRadius) * 18) * this.release * 2.8;
        const wave = Math.sin(distNormalized * rippleFactor + angle - this.time + ring);
        const waveNormalized = (wave + 1) / 2;
        const waveEdged = Utils.smoothStep(waveNormalized, .5 - this.edge, .5 + this.edge);
        const tileSize = this.size * .2 + this.size * .8 * waveEdged;
        const tileX = x + (this.size - tileSize) / 2;
        const tileY = y + (this.size - tileSize) / 2;
        this.ctx.fillStyle = this.colors[i]?.[j] || this.blankColor;
        this.ctx.fillRect(tileX, tileY, tileSize, tileSize);
      }
    }
  }

  get state() { return { active:this.active, pressure:this.pressure, release:this.release, center:[this.centerX,this.centerY], ghostState:this.ghostState, rows:this.rows, cols:this.cols }; }
}

let audioContext = null;
function ensureAudio() {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}
function tone(frequency, duration, gainValue, type='sine') {
  const ctx = ensureAudio();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
  gain.gain.setValueAtTime(.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + .02);
  gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(); oscillator.stop(ctx.currentTime + duration + .03);
}
function sweepTone() {
  const ctx = ensureAudio();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.frequency.setValueAtTime(160, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + .42);
  gain.gain.setValueAtTime(.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(.025, ctx.currentTime + .025);
  gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .42);
  oscillator.connect(gain).connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + .45);
}

try {
  if (forceError || !canvas.getContext('2d')) throw new Error('Forced Canvas error');
  const swirl = new TiledSwirl(canvas);
  window.__TILE_VORTEX__ = { baselineMode, swirl, get state() { return swirl.state; }, reset:() => swirl.reset() };
} catch (error) {
  console.error(error);
  document.querySelector('#loader').hidden = true;
  errorPanel.hidden = false;
}
