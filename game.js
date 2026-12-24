/**
 * G1370: Kinetic Aperture
 * 2D HTML5 Canvas Arcade Game
 */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI Elements
const hud = document.getElementById("hud");
const levelValue = document.getElementById("levelValue");
const timerValue = document.getElementById("timerValue");
const lightValue = document.getElementById("lightValue");
const capturesValue = document.getElementById("capturesValue");
const scoreValue = document.getElementById("scoreValue");
const captureToast = document.getElementById("captureToast");
const windValue = document.getElementById("windValue");
const waterValue = document.getElementById("waterValue");
const alignmentValue = document.getElementById("alignmentValue");
const windBar = document.getElementById("windBar");
const windIndicator = document.getElementById("windIndicator");
const waterBar = document.getElementById("waterBar");
const alignmentBar = document.getElementById("alignmentBar");
const momentumValue = document.getElementById("momentumValue");
const momentumBar = document.getElementById("momentumBar");

const hudStartBtn = document.getElementById("hudStartBtn");
const hudPauseBtn = document.getElementById("hudPauseBtn");
const hudRestartBtn = document.getElementById("hudRestartBtn");
const muteBtn = document.getElementById("muteBtn");

const menuOverlay = document.getElementById("menuOverlay");
const levelSelectOverlay = document.getElementById("levelSelectOverlay");
const instructionsOverlay = document.getElementById("instructionsOverlay");
const quitOverlay = document.getElementById("quitOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");
const finalVictoryOverlay = document.getElementById("finalVictoryOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");

const menuHighScore = document.getElementById("menuHighScore");
const victoryTitle = document.getElementById("victoryTitle");
const victoryScore = document.getElementById("victoryScore");
const victoryCaptures = document.getElementById("victoryCaptures");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const retryVictoryBtn = document.getElementById("retryVictoryBtn");
const finalVictoryScore = document.getElementById("finalVictoryScore");
const finalVictoryCaptures = document.getElementById("finalVictoryCaptures");
const finalRestartBtn = document.getElementById("finalRestartBtn");
const finalMenuBtn = document.getElementById("finalMenuBtn");
const failureReason = document.getElementById("failureReason");
const finalScore = document.getElementById("finalScore");
const finalHighScore = document.getElementById("finalHighScore");

const startBtn = document.getElementById("startBtn");
const levelSelectBtn = document.getElementById("levelSelectBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const quitBtn = document.getElementById("quitBtn");
const selectLevel1Btn = document.getElementById("selectLevel1Btn");
const selectLevel2Btn = document.getElementById("selectLevel2Btn");
const level2Status = document.getElementById("level2Status");
const levelSelectBackBtn = document.getElementById("levelSelectBackBtn");
const instructionsBackBtn = document.getElementById("instructionsBackBtn");
const quitReturnBtn = document.getElementById("quitReturnBtn");
const resumeBtn = document.getElementById("resumeBtn");
const restartPauseBtn = document.getElementById("restartPauseBtn");
const restartBtn = document.getElementById("restartBtn");

const STORAGE_KEY = "g1370_kinetic_aperture_highscore";
const UNLOCK_KEY = "g1370_kinetic_aperture_unlocked";

// Utility math helpers
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function angleDiff(a, b) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Lightweight procedural Web Audio synthesizer
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicInterval = null;
    this.noteIndex = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.startMusic();
  }

  startMusic() {
    if (this.musicInterval) return;
    const scale = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63];
    this.musicInterval = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const freq = scale[this.noteIndex % scale.length];
      this.noteIndex += 1;
      this.playTone(freq, 0.85, "sine", 0.025, freq * 1.01);
    }, 900);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = "sine", volume = 0.12, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  capture(multiplier) {
    const base = 440 + Math.min(multiplier * 40, 400);
    this.playTone(base, 0.14, "triangle", 0.12, base * 1.35);
  }

  crush() {
    this.playTone(160, 0.12, "sawtooth", 0.1, 65);
  }

  hit() {
    this.playTone(110, 0.28, "square", 0.16, 40);
  }

  pulse() {
    this.playTone(220, 0.45, "sine", 0.2, 55);
    this.playTone(660, 0.3, "triangle", 0.1, 180);
  }

  crankTick() {
    this.playTone(240, 0.03, "triangle", 0.035, 140);
  }

  windGust() {
    this.playTone(180, 0.35, "sine", 0.06, 320);
  }

  waterRipple() {
    this.playTone(150, 0.25, "sine", 0.05, 240);
  }

  uiClick() {
    this.playTone(520, 0.05, "triangle", 0.06, 680);
  }
}

/**
 * Visual particle for impacts, captures, and ambient energy
 */
class Particle {
  constructor(x, y, vx, vy, color, size, life) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = clamp(this.life / this.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/**
 * Expanding ring shockwave
 */
class Shockwave {
  constructor(x, y, maxRadius, color, lineWidth = 4) {
    this.x = x;
    this.y = y;
    this.radius = 20;
    this.maxRadius = maxRadius;
    this.color = color;
    this.lineWidth = lineWidth;
    this.life = 0.45;
    this.maxLife = 0.45;
  }

  update(dt) {
    this.life -= dt;
    const progress = 1 - clamp(this.life / this.maxLife, 0, 1);
    this.radius = lerp(20, this.maxRadius, 1 - Math.pow(1 - progress, 3));
  }

  draw(ctx) {
    const alpha = clamp(this.life / this.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.lineWidth * alpha;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Incoming Photon Core (cyan/gold) or Void Shard (crimson)
 */
class Entity {
  constructor(x, y, vx, vy, type) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.type = type; // "core" | "shard"
    this.radius = type === "core" ? 10 : 12;
    this.angle = Math.atan2(vy, vx);
    this.spin = (Math.random() - 0.5) * 6;
    this.rot = Math.random() * Math.PI * 2;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.spin * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);

    if (this.type === "core") {
      ctx.shadowBlur = 14;
      ctx.shadowColor = "#38bdf8";
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.shadowBlur = 14;
      ctx.shadowColor = "#f43f5e";
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      const spikes = 4;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? this.radius * 1.25 : this.radius * 0.55;
        const a = (i * Math.PI) / spikes;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Central Kinetic Aperture controlled by the player
 */
class Aperture {
  constructor() {
    this.angle = 0;
    this.targetAngle = 0;
    this.angularVelocity = 0;
    this.rotateDir = 0; // -1 left, 1 right, 0 none
    this.angularAccel = 14;
    this.openAmount = 1; // 1 = wide open iris, 0 = closed iris
    this.bladeVelocity = 0;
    this.constricting = false;
    this.baseRadius = 72;
    this.gateHalfArc = 0.52;
    this.interactionGlow = 0;
    this.bladeCount = 8;
    this.targetSilhouetteAngle = Math.PI * 0.25;
    this.alignmentLockProgress = 0; // 0 to 1
    this.captured = false;
    this.momentum = 0; // 0 to 100
  }

  triggerFeedback(amount = 1) {
    this.interactionGlow = Math.min(1, Math.max(this.interactionGlow, amount));
    this.momentum = Math.min(100, this.momentum + amount * 8);
  }

  update(dt) {
    // Momentum-crank rotational physics
    if (this.rotateDir !== 0) {
      this.angularVelocity += this.rotateDir * this.angularAccel * dt;
      this.targetAngle = this.angle;
      this.momentum = Math.min(100, this.momentum + 42 * dt);
      this.interactionGlow = Math.min(1, Math.max(this.interactionGlow, 0.75));
    } else {
      const diff = angleDiff(this.angle, this.targetAngle);
      this.angularVelocity += diff * 26 * dt;
      this.momentum = Math.max(0, this.momentum - 18 * dt);
    }

    this.angularVelocity *= Math.pow(0.06, dt); // smooth mechanical damping
    this.angle += this.angularVelocity * dt;
    if (this.rotateDir !== 0) {
      this.targetAngle = this.angle;
    }

    // Spring-damped iris blade opening/closing
    const targetOpen = this.constricting ? 0.12 : 1;
    const openDiff = targetOpen - this.openAmount;
    this.bladeVelocity += openDiff * 48 * dt;
    this.bladeVelocity *= Math.pow(0.02, dt);
    this.openAmount = clamp(this.openAmount + this.bladeVelocity * dt, 0.08, 1);

    this.interactionGlow = Math.max(0, this.interactionGlow - dt * 2.8);
  }

  getSilhouetteSharpness() {
    const diff = Math.abs(angleDiff(this.angle, this.targetSilhouetteAngle));
    return clamp(1 - diff / 0.65, 0, 1);
  }

  getCurrentRadius() {
    return lerp(34, this.baseRadius, this.openAmount);
  }

  isAngleInGate(incomingAngle) {
    if (this.openAmount < 0.35) return false;
    const diff = Math.abs(angleDiff(this.angle, incomingAngle));
    return diff <= this.gateHalfArc * this.openAmount;
  }

  draw(ctx, cx, cy, pulseReady) {
    const r = this.getCurrentRadius();
    const gateArc = this.gateHalfArc * this.openAmount;
    const sharpness = this.getSilhouetteSharpness(level);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer brass housing ring
    ctx.strokeStyle = "#8a6642";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, this.baseRadius + 14, 0, Math.PI * 2);
    ctx.stroke();

    // Central silhouette projection (sharpens when aligned)
    ctx.save();
    ctx.rotate(this.targetSilhouetteAngle);
    const isAligned = sharpness >= 0.85;
    ctx.globalAlpha = 0.3 + sharpness * 0.7;
    ctx.fillStyle = isAligned ? "#fbbf24" : "#f43f5e";
    ctx.shadowBlur = isAligned ? 20 : 6;
    ctx.shadowColor = isAligned ? "#fbbf24" : "#f43f5e";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();

    // External target silhouette marker(s) & alignment indicator
    const targets = level >= 2 ? [this.targetSilhouetteAngle, this.targetSilhouetteAngle2] : [this.targetSilhouetteAngle];
    const markerR = this.baseRadius + 46;
    for (const tAngle of targets) {
      ctx.save();
      ctx.rotate(tAngle);
      const tAligned = Math.abs(angleDiff(this.angle, tAngle)) <= 0.12;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = tAligned ? "#2dd4bf" : "rgba(244, 63, 94, 0.75)";
      ctx.lineWidth = tAligned ? 3.5 : 2;
      ctx.setLineDash(tAligned ? [] : [5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, markerR, -0.28, 0.28);
      ctx.stroke();
      ctx.setLineDash([]);

      if (tAligned && this.alignmentLockProgress > 0.02) {
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, markerR + 7, -0.28, -0.28 + 0.56 * this.alignmentLockProgress);
        ctx.stroke();
      }

      ctx.fillStyle = tAligned ? "#2dd4bf" : "#f43f5e";
      ctx.beginPath();
      ctx.moveTo(markerR + 12, 0);
      ctx.lineTo(markerR + 4, -6);
      ctx.lineTo(markerR - 2, 0);
      ctx.lineTo(markerR + 4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Rotating iris shutter blades
    ctx.save();
    ctx.rotate(this.angle);

    for (let i = 0; i < this.bladeCount; i++) {
      const bladeAngle = (i * Math.PI * 2) / this.bladeCount;
      ctx.save();
      ctx.rotate(bladeAngle);

      const pivotR = this.baseRadius + 6;
      const swing = lerp(0.55, 0.05, this.openAmount);
      ctx.translate(pivotR, 0);
      ctx.rotate(swing);

      ctx.fillStyle = this.constricting ? "#3b232e" : "#252c3d";
      ctx.strokeStyle = this.constricting ? "#fb7185" : "#d9a05b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(-26, -24, -46, -4);
      ctx.lineTo(-34, 14);
      ctx.quadraticCurveTo(-14, 12, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brass pivot rivet
      ctx.fillStyle = "#d9a05b";
      ctx.beginPath();
      ctx.arc(-4, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Momentum-crank arm & counterweight
    ctx.save();
    ctx.strokeStyle = "#d9a05b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.baseRadius + 14, 0);
    ctx.lineTo(this.baseRadius + 30, 0);
    ctx.stroke();
    ctx.fillStyle = pulseReady ? "#fbbf24" : "#e2e8f0";
    ctx.beginPath();
    ctx.arc(this.baseRadius + 32, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gate guide markers & interactive aim indicator
    if (this.openAmount > 0.2) {
      ctx.shadowBlur = 10 + this.interactionGlow * 14;
      ctx.shadowColor = "#38bdf8";
      ctx.strokeStyle = this.interactionGlow > 0.15 ? "#bae6fd" : "#38bdf8";
      ctx.lineWidth = 3 + this.interactionGlow * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, -gateArc, gateArc);
      ctx.stroke();

      ctx.fillStyle = this.interactionGlow > 0.15 ? "#fbbf24" : "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(r + 14, 0);
      ctx.lineTo(r + 5, -5);
      ctx.lineTo(r + 5, 5);
      ctx.closePath();
      ctx.fill();
    }

    if (this.interactionGlow > 0.05) {
      ctx.strokeStyle = `rgba(94, 234, 212, ${this.interactionGlow * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Wind-powered Clockwork Workshop Environment
 * Renders atmospheric sky, clouds, distant windmills, interlocking gears,
 * mechanical structures, and drifting wind motes.
 */
class Environment {
  constructor() {
    this.time = 0;
    this.gears = [
      { rx: 0.1, ry: 0.18, radius: 92, teeth: 16, speed: 0.22, color: "#3b2f2f", rim: "#7c5c3e", spokes: 6 },
      { rx: 0.21, ry: 0.12, radius: 54, teeth: 10, speed: -0.37, color: "#2d3344", rim: "#9a744b", spokes: 4 },
      { rx: 0.88, ry: 0.2, radius: 108, teeth: 18, speed: -0.18, color: "#352c2b", rim: "#8a6642", spokes: 6 },
      { rx: 0.78, ry: 0.14, radius: 58, teeth: 11, speed: 0.34, color: "#2a3040", rim: "#a97e50", spokes: 5 },
      { rx: 0.12, ry: 0.84, radius: 115, teeth: 20, speed: -0.16, color: "#2b2a33", rim: "#8f6a45", spokes: 6 },
      { rx: 0.24, ry: 0.9, radius: 62, teeth: 12, speed: 0.3, color: "#3a302e", rim: "#b08454", spokes: 4 },
      { rx: 0.86, ry: 0.85, radius: 124, teeth: 22, speed: 0.15, color: "#2c2b35", rim: "#8c6742", spokes: 6 },
      { rx: 0.74, ry: 0.92, radius: 64, teeth: 12, speed: -0.29, color: "#3a312f", rim: "#b58958", spokes: 5 },
      { rx: 0.5, ry: 0.5, radius: 155, teeth: 28, speed: 0.08, color: "rgba(35, 41, 58, 0.55)", rim: "rgba(180, 134, 82, 0.35)", spokes: 8 }
    ];

    this.windmills = [
      { rx: 0.18, ry: 0.66, scale: 0.85, speed: 0.65, blades: 4, towerH: 150 },
      { rx: 0.82, ry: 0.68, scale: 0.95, speed: 0.52, blades: 6, towerH: 170 },
      { rx: 0.34, ry: 0.72, scale: 0.55, speed: 0.85, blades: 4, towerH: 105 },
      { rx: 0.67, ry: 0.73, scale: 0.6, speed: 0.75, blades: 4, towerH: 112 }
    ];

    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * 1.2,
      y: 0.1 + (i % 3) * 0.11,
      w: 140 + (i % 3) * 70,
      h: 28 + (i % 2) * 14,
      speed: 0.008 + (i % 4) * 0.004,
      alpha: 0.08 + (i % 3) * 0.03
    }));

    this.motes = Array.from({ length: 36 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      vx: 0.015 + Math.random() * 0.03,
      vy: (Math.random() - 0.5) * 0.008,
      alpha: 0.2 + Math.random() * 0.45
    }));
  }

  update(dt, windState = "STEADY") {
    const windMult = windState === "GUST" ? 1.85 : windState === "LULL" ? 0.4 : 1;
    this.time += dt * windMult;
    for (const c of this.clouds) {
      c.x += c.speed * windMult * dt;
      if (c.x > 1.2) c.x = -0.2;
    }
    for (const m of this.motes) {
      m.x += m.vx * windMult * dt;
      m.y += (m.vy + Math.sin(this.time * 1.5 + m.x * 10) * 0.004) * dt;
      if (m.x > 1.05) m.x = -0.05;
      if (m.y < -0.05) m.y = 1.05;
      if (m.y > 1.05) m.y = -0.05;
    }
  }

  drawGear(ctx, x, y, radius, teeth, angle, fill, rim, spokes) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const outerR = radius;
    const innerR = radius * 0.86;
    const holeR = radius * 0.62;

    // Gear teeth & body
    ctx.fillStyle = fill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.48;
      const a3 = a0 + step * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner cutout ring
    ctx.fillStyle = "#161c2c";
    ctx.beginPath();
    ctx.arc(0, 0, holeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(3, radius * 0.08);
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * holeR, Math.sin(a) * holeR);
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawWindmill(ctx, x, y, scale, speed, blades, towerH) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Lattice tower
    ctx.strokeStyle = "rgba(180, 140, 95, 0.35)";
    ctx.fillStyle = "rgba(25, 30, 46, 0.85)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-22, towerH);
    ctx.lineTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.lineTo(22, towerH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cross braces
    for (let h = 25; h < towerH; h += 30) {
      const w = lerp(8, 21, h / towerH);
      ctx.beginPath();
      ctx.moveTo(-w, h);
      ctx.lineTo(w, h);
      ctx.stroke();
    }

    // Spinning wind blades
    ctx.rotate(this.time * speed);
    for (let i = 0; i < blades; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / blades);
      ctx.fillStyle = "rgba(235, 208, 168, 0.22)";
      ctx.strokeStyle = "rgba(217, 160, 91, 0.55)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(78, -9);
      ctx.lineTo(84, 5);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hub
    ctx.fillStyle = "#d9a05b";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }

  draw(ctx, width, height, level = 1) {
    // 1. Atmospheric twilight sky gradient (deeper copper-storm palette in Level 2+)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (level >= 2) {
      skyGrad.addColorStop(0, "#0b0e1a");
      skyGrad.addColorStop(0.45, "#191c30");
      skyGrad.addColorStop(0.78, "#2b2438");
      skyGrad.addColorStop(1, "#452c2e");
    } else {
      skyGrad.addColorStop(0, "#0f1526");
      skyGrad.addColorStop(0.45, "#1b253b");
      skyGrad.addColorStop(0.78, "#2c3548");
      skyGrad.addColorStop(1, "#3f333a");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Level 2+ Dual Mechanical Lanes
    if (level >= 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(217, 160, 91, 0.22)";
      ctx.lineWidth = 2;
      for (const ry of [0.32, 0.68]) {
        ctx.beginPath();
        ctx.moveTo(0, height * ry);
        ctx.lineTo(width, height * ry);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Soft horizon glow
    const horizonGrad = ctx.createRadialGradient(width * 0.5, height * 0.78, 20, width * 0.5, height * 0.78, width * 0.6);
    horizonGrad.addColorStop(0, "rgba(245, 158, 11, 0.14)");
    horizonGrad.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Drifting stylized clouds
    for (const c of this.clouds) {
      ctx.fillStyle = `rgba(226, 232, 240, ${c.alpha})`;
      ctx.beginPath();
      ctx.roundRect(c.x * width, c.y * height, c.w, c.h, c.h / 2);
      ctx.fill();
    }

    // 3. Distant mechanical horizon & windmills
    for (const wm of this.windmills) {
      this.drawWindmill(ctx, wm.rx * width, wm.ry * height, wm.scale, wm.speed, wm.blades, wm.towerH);
    }

    // 4. Workshop floor & overhead brass gantry pipes
    ctx.fillStyle = "#121622";
    ctx.fillRect(0, height * 0.84, width, height * 0.16);
    ctx.strokeStyle = "rgba(217, 160, 91, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.84);
    ctx.lineTo(width, height * 0.84);
    ctx.stroke();

    // Overhead structural beam
    ctx.fillStyle = "#141926";
    ctx.fillRect(0, 0, width, 16);
    ctx.strokeStyle = "rgba(217, 160, 91, 0.28)";
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(width, 16);
    ctx.stroke();

    // 5. Interlocking clockwork gears
    for (const g of this.gears) {
      this.drawGear(
        ctx,
        g.rx * width,
        g.ry * height,
        g.radius,
        g.teeth,
        this.time * g.speed,
        g.color,
        g.rim,
        g.spokes
      );
    }

    // 6. Subtle wind currents & drifting motes
    ctx.strokeStyle = "rgba(226, 232, 240, 0.05)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const y = height * (0.22 + i * 0.16);
      const offset = ((this.time * 45 + i * 180) % (width + 300)) - 150;
      ctx.beginPath();
      ctx.moveTo(offset, y);
      ctx.quadraticCurveTo(offset + 70, y - 10, offset + 140, y);
      ctx.stroke();
    }

    for (const m of this.motes) {
      ctx.fillStyle = `rgba(253, 230, 138, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Main Game Controller
 */
class Game {
  constructor() {
    this.state = "MENU"; // MENU | PLAYING | PAUSED | GAMEOVER
    this.width = 0;
    this.height = 0;
    this.cx = 0;
    this.cy = 0;

    this.sound = new SoundEngine();
    this.environment = new Environment();
    this.aperture = new Aperture();
    this.aperture2 = new Aperture();

    this.entities = [];
    this.particles = [];
    this.shockwaves = [];

    this.score = 0;
    this.captures = 0;
    this.level = 1;
    this.multiplier = 1;
    this.integrity = 100;
    this.pulseEnergy = 0;
    this.windPower = 62;
    this.windState = "STEADY"; // STEADY | GUST | LULL
    this.windTimer = 5;
    this.waterLevel = 42;
    this.targetWaterLevel = 42;
    this.waterRiseTimer = 10;
    this.targetWaterLevel = 42;
    this.waterRiseTimer = 10;
    this.alignmentProgress = 0;
    this.waterLevel = 20;
    this.targetWaterLevel = 20;
    this.waterRiseTimer = 10;
    this.maxLightTime = 45;
    this.lightRemaining = 45;
    this.highScore = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);

    this.spawnTimer = 0;
    this.elapsed = 0;
    this.screenShake = 0;
    this.lastTime = performance.now();

    this.initEvents();
    this.resize();
    this.updateHighScoreUI();
    requestAnimationFrame((t) => this.loop(t));
  }

  initEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("mousemove", (e) => {
      if (this.level >= 2) {
        const offset = this.getDualOffset();
        const active = e.clientX < this.cx ? this.aperture : this.aperture2;
        const ax = e.clientX < this.cx ? this.cx - offset : this.cx + offset;
        active.targetAngle = Math.atan2(e.clientY - this.cy, e.clientX - ax);
        if (this.state === "PLAYING") active.triggerFeedback(0.45);
      } else {
        const dx = e.clientX - this.cx;
        const dy = e.clientY - this.cy;
        this.aperture.targetAngle = Math.atan2(dy, dx);
        if (this.state === "PLAYING") {
          this.aperture.triggerFeedback(0.45);
        }
      }
    });

    window.addEventListener("mousedown", (e) => {
      if (this.state !== "PLAYING") return;
      if (e.button === 0) {
        this.aperture.constricting = true;
        this.aperture.triggerFeedback(1);
      } else if (e.button === 2) {
        this.triggerPulse();
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) {
        this.aperture.constricting = false;
        this.aperture.triggerFeedback(0.6);
      }
    });

    window.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("keydown", (e) => {
      if (e.code === "ArrowLeft") {
        this.aperture.rotateDir = -1;
      } else if (e.code === "ArrowRight") {
        this.aperture.rotateDir = 1;
      } else if (e.code === "KeyA") {
        if (this.level >= 2) this.aperture2.rotateDir = -1;
        else this.aperture.rotateDir = -1;
      } else if (e.code === "KeyD") {
        if (this.level >= 2) this.aperture2.rotateDir = 1;
        else this.aperture.rotateDir = 1;
      } else if (e.code === "Space") {
        if (this.state === "PLAYING") {
          e.preventDefault();
          this.aperture.constricting = true;
          this.aperture.triggerFeedback(1);
        }
      } else if (e.code === "KeyE") {
        if (this.state === "PLAYING") {
          this.triggerPulse();
        }
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (this.state === "PLAYING") this.pause();
        else if (this.state === "PAUSED") this.resume();
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft") {
        if (this.aperture.rotateDir === -1) this.aperture.rotateDir = 0;
      } else if (e.code === "ArrowRight") {
        if (this.aperture.rotateDir === 1) this.aperture.rotateDir = 0;
      } else if (e.code === "KeyA") {
        if (this.aperture2.rotateDir === -1) this.aperture2.rotateDir = 0;
        if (this.aperture.rotateDir === -1) this.aperture.rotateDir = 0;
      } else if (e.code === "KeyD") {
        if (this.aperture2.rotateDir === 1) this.aperture2.rotateDir = 0;
        if (this.aperture.rotateDir === 1) this.aperture.rotateDir = 0;
      } else if (e.code === "Space") {
        this.aperture.constricting = false;
        this.aperture.triggerFeedback(0.6);
      }
    });

    startBtn.addEventListener("click", () => this.start(1));
    levelSelectBtn.addEventListener("click", () => this.openLevelSelect());
    instructionsBtn.addEventListener("click", () => {
      menuOverlay.classList.add("hidden");
      instructionsOverlay.classList.remove("hidden");
    });
    quitBtn.addEventListener("click", () => {
      menuOverlay.classList.add("hidden");
      quitOverlay.classList.remove("hidden");
    });
    selectLevel1Btn.addEventListener("click", () => this.start(1));
    selectLevel2Btn.addEventListener("click", () => {
      if (this.unlockedLevel >= 2) this.start(2);
    });
    levelSelectBackBtn.addEventListener("click", () => {
      levelSelectOverlay.classList.add("hidden");
      menuOverlay.classList.remove("hidden");
    });
    instructionsBackBtn.addEventListener("click", () => {
      instructionsOverlay.classList.add("hidden");
      menuOverlay.classList.remove("hidden");
    });
    quitReturnBtn.addEventListener("click", () => {
      quitOverlay.classList.add("hidden");
      menuOverlay.classList.remove("hidden");
    });
    restartBtn.addEventListener("click", () => this.start(this.level));
    restartPauseBtn.addEventListener("click", () => this.start(this.level));
    resumeBtn.addEventListener("click", () => this.resume());
    nextLevelBtn.addEventListener("click", () => this.startNextLevel());
    retryVictoryBtn.addEventListener("click", () => this.start());
    finalRestartBtn.addEventListener("click", () => this.start());
    finalMenuBtn.addEventListener("click", () => this.returnToMenu());

    hudStartBtn.addEventListener("click", () => this.start());
    hudPauseBtn.addEventListener("click", () => {
      if (this.state === "PLAYING") this.pause();
      else if (this.state === "PAUSED") this.resume();
    });
    hudRestartBtn.addEventListener("click", () => this.start());

    muteBtn.addEventListener("click", () => {
      const muted = this.sound.toggleMute();
      muteBtn.textContent = muted ? "🔇" : "🔊";
    });

    document.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.sound.init();
        this.sound.uiClick();
      });
    });
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.floor(this.width * dpr);
    canvas.height = Math.floor(this.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.cx = this.width / 2;
    this.cy = this.height / 2;
  }

  getDualOffset() {
    return Math.min(180, Math.max(110, this.width * 0.14));
  }

  openLevelSelect() {
    menuOverlay.classList.add("hidden");
    const lv2Unlocked = this.unlockedLevel >= 2;
    selectLevel2Btn.disabled = !lv2Unlocked;
    level2Status.textContent = lv2Unlocked ? "UNLOCKED" : "LOCKED";
    level2Status.className = `level-status ${lv2Unlocked ? "unlocked" : "locked"}`;
    levelSelectOverlay.classList.remove("hidden");
  }

  start(startLevel = 1) {
    this.sound.init();
    this.state = "PLAYING";
    this.entities = [];
    this.particles = [];
    this.shockwaves = [];

    this.score = 0;
    this.captures = 0;
    this.level = startLevel;
    this.multiplier = 1;
    this.integrity = 100;
    this.pulseEnergy = 35;
    this.windPower = 62;
    this.windState = "STEADY"; // STEADY | GUST | LULL
    this.windTimer = 5;
    this.waterLevel = 42;
    this.targetWaterLevel = 42;
    this.waterRiseTimer = 10;
    this.targetWaterLevel = 42;
    this.waterRiseTimer = 10;
    this.alignmentProgress = 0;
    this.maxLightTime = startLevel >= 2 ? 35 : 60;
    this.lightRemaining = this.maxLightTime;
    this.lowMomentumTimer = 0;
    this.spawnTimer = 0.5;
    this.elapsed = 0;
    this.screenShake = 0;

    this.aperture.targetSilhouetteAngle = Math.PI * 0.25;
    this.aperture.alignmentLockProgress = 0;
    this.aperture.captured = false;
    this.aperture.momentum = 0;
    this.aperture.angularVelocity = 0;
    this.aperture.rotateDir = 0;
    this.aperture.constricting = false;

    this.aperture2.targetSilhouetteAngle = -Math.PI * 0.75;
    this.aperture2.alignmentLockProgress = 0;
    this.aperture2.captured = false;
    this.aperture2.momentum = 0;
    this.aperture2.angularVelocity = 0;
    this.aperture2.rotateDir = 0;
    this.aperture2.constricting = false;
    this.lastTime = performance.now();
    this.tutorialStep = 0;
    this.tutorialTimer = 0;

    menuOverlay.classList.add("hidden");
    levelSelectOverlay.classList.add("hidden");
    instructionsOverlay.classList.add("hidden");
    quitOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    finalVictoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");

    this.updateHUD();
  }

  returnToMenu() {
    this.state = "MENU";
    finalVictoryOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  showFinalVictory() {
    this.state = "VICTORY";
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    }
    this.updateHighScoreUI();
    finalVictoryScore.textContent = this.score;
    finalVictoryCaptures.textContent = this.captures;
    finalVictoryOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  startNextLevel() {
    this.level += 1;
    this.alignmentProgress = 0;
    this.waterLevel = 20;
    this.targetWaterLevel = 20;
    this.waterRiseTimer = 10;
    this.maxLightTime = 35;
    this.lightRemaining = this.maxLightTime;
    this.lowMomentumTimer = 0;
    this.state = "PLAYING";
    victoryOverlay.classList.add("hidden");
    this.lastTime = performance.now();
    this.updateHUD();
  }

  showVictory() {
    this.state = "VICTORY";
    if (this.unlockedLevel < 2) {
      this.unlockedLevel = 2;
      localStorage.setItem(UNLOCK_KEY, "2");
    }
    victoryTitle.textContent = `LEVEL ${this.level} COMPLETE`;
    victoryScore.textContent = this.score;
    victoryCaptures.textContent = this.captures;
    victoryOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  pause() {
    this.state = "PAUSED";
    pauseOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  resume() {
    this.state = "PLAYING";
    pauseOverlay.classList.add("hidden");
    this.lastTime = performance.now();
    this.updateHUD();
  }

  gameOver(reason = "Aperture integrity failed.") {
    this.state = "GAMEOVER";
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    }
    failureReason.textContent = reason;
    finalScore.textContent = this.score;
    finalHighScore.textContent = this.highScore;
    this.updateHighScoreUI();

    gameOverOverlay.classList.remove("hidden");
    this.updateHUD();
  }

  updateHighScoreUI() {
    menuHighScore.textContent = this.highScore;
  }

  updateHUD() {
    levelValue.textContent = this.level;
    const mins = String(Math.floor(this.elapsed / 60)).padStart(2, "0");
    const secs = String(Math.floor(this.elapsed % 60)).padStart(2, "0");
    timerValue.textContent = `${mins}:${secs}`;
    const lightSecs = Math.ceil(clamp(this.lightRemaining, 0, this.maxLightTime));
    lightValue.textContent = `${lightSecs}s`;
    lightValue.style.color = lightSecs <= 12 ? "#f43f5e" : lightSecs <= 22 ? "#fbbf24" : "#f8fafc";
    capturesValue.textContent = this.captures;
    scoreValue.textContent = this.score;

    const windPct = Math.round(clamp(this.windPower, 0, 100));
    const waterPct = Math.round(clamp(this.waterLevel, 0, 100));
    const alignPct = Math.round(clamp(this.alignmentProgress, 0, 100));
    const momentumPct = Math.round(clamp(this.aperture.momentum, 0, 100));

    windValue.textContent = `${windPct}%`;
    waterValue.textContent = `${waterPct}%`;
    alignmentValue.textContent = `${alignPct}%`;
    momentumValue.textContent = `${momentumPct}%`;

    windBar.style.width = `${windPct}%`;
    windIndicator.className = `wind-indicator ${this.windState.toLowerCase()}`;
    windIndicator.textContent = this.windState === "GUST" ? "≈≈" : this.windState === "LULL" ? "·" : "≈";
    waterBar.style.width = `${waterPct}%`;
    alignmentBar.style.width = `${alignPct}%`;
    momentumBar.style.width = `${momentumPct}%`;

    hudStartBtn.disabled = this.state === "PLAYING" || this.state === "PAUSED";
    hudPauseBtn.disabled = this.state !== "PLAYING" && this.state !== "PAUSED";
    hudPauseBtn.textContent = this.state === "PAUSED" ? "Resume" : "Pause";
  }

  showCaptureNotification(message) {
    captureToast.textContent = message;
    captureToast.classList.remove("hidden");
    captureToast.style.animation = "none";
    void captureToast.offsetWidth; // trigger reflow to restart animation
    captureToast.style.animation = "";
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      captureToast.classList.add("hidden");
    }, 1400);
  }

  triggerPulse() {
    if (this.pulseEnergy < 100) return;
    this.pulseEnergy = 0;
    this.sound.pulse();
    this.screenShake = 14;
    this.shockwaves.push(new Shockwave(this.cx, this.cy, Math.max(this.width, this.height) * 0.55, "#fbbf24", 6));

    for (const ent of this.entities) {
      if (ent.dead) continue;
      ent.dead = true;
      if (ent.type === "shard") {
        this.score += 25 * this.multiplier;
        this.spawnBurst(ent.x, ent.y, "#fbbf24", 12);
      } else {
        this.score += 15 * this.multiplier;
        this.spawnBurst(ent.x, ent.y, "#38bdf8", 10);
      }
    }
    this.updateHUD();
  }

  spawnEntity() {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.hypot(this.width, this.height) * 0.55 + 30;
    const x = this.cx + Math.cos(angle) * spawnDist;
    const y = this.cy + Math.sin(angle) * spawnDist;

    const speed = 135 + Math.min(this.elapsed * 3.2, 220) + Math.random() * 40;
    const vx = -Math.cos(angle) * speed;
    const vy = -Math.sin(angle) * speed;

    const isCore = Math.random() < 0.48;
    this.entities.push(new Entity(x, y, vx, vy, isCore ? "core" : "shard"));
  }

  spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 200;
      this.particles.push(
        new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, color, 2 + Math.random() * 3, 0.35 + Math.random() * 0.3)
      );
    }
  }

  update(dt) {
    this.environment.update(dt, this.windState);
    if (this.state !== "PLAYING") return;

    this.elapsed += dt;
    this.lightRemaining -= dt;
    if (this.lightRemaining <= 0) {
      this.lightRemaining = 0;
      this.updateHUD();
      this.gameOver("The workshop light faded completely.");
      return;
    }

    // Track prolonged momentum loss (after initial 5s grace period)
    if (this.elapsed > 5 && this.aperture.momentum <= 2) {
      this.lowMomentumTimer += dt;
      if (this.lowMomentumTimer >= 8) {
        this.updateHUD();
        this.gameOver("Aperture momentum was lost for too long.");
        return;
      }
    } else {
      this.lowMomentumTimer = 0;
    }

    // Dynamic wind gusts & lulls (introduced gradually in Level 1, stronger in Level 2+)
    this.windTimer -= dt;
    if (this.windTimer <= 0) {
      const roll = Math.random();
      const allowLull = this.level > 1 || this.elapsed >= 15;
      const lullChance = this.level === 1 ? 0.2 : 0.38;
      if (roll < 0.42) {
        this.windState = "GUST";
        this.windTimer = (this.level >= 2 ? 2.8 : 3.5) + Math.random() * 2;
        this.sound.windGust();
      } else if (allowLull && roll < 0.42 + lullChance) {
        this.windState = "LULL";
        this.windTimer = (this.level >= 2 ? 3.0 : 2.5) + Math.random() * 2;
      } else {
        this.windState = "STEADY";
        this.windTimer = 3.5 + Math.random() * 2.5;
      }
    }

    const gustTarget = this.level >= 2 ? 98 : 92;
    const lullTarget = this.level >= 2 ? 12 : 18;
    const targetWind = this.windState === "GUST" ? gustTarget : this.windState === "LULL" ? lullTarget : 56;
    const windLerpSpeed = this.level >= 2 ? 2.4 : 1.8;
    this.windPower = lerp(this.windPower, targetWind + Math.sin(this.elapsed * 1.6) * (this.level >= 2 ? 12 : 8), Math.min(1, dt * windLerpSpeed));

    if (this.windState === "GUST") {
      this.aperture.momentum = Math.min(100, this.aperture.momentum + 12 * dt);
    } else if (this.windState === "LULL") {
      const lullDrain = this.level === 1 ? 5 : 12;
      this.aperture.momentum = Math.max(0, this.aperture.momentum - lullDrain * dt);
    }

    if (this.level >= 2) {
      this.waterRiseTimer -= dt;
      if (this.waterRiseTimer <= 0) {
        this.waterRiseTimer = 10;
        this.targetWaterLevel = Math.min(95, this.targetWaterLevel + 14);
        this.sound.waterRipple();
      }
      this.waterLevel = lerp(this.waterLevel, this.targetWaterLevel, Math.min(1, dt * 1.5));
    } else {
      this.waterLevel = clamp(this.waterLevel + (this.aperture.constricting ? 4 : -1.2) * dt, 10, 100);
    }
    this.screenShake = Math.max(0, this.screenShake - dt * 35);
    this.aperture.update(dt);
    if (this.level >= 2) {
      this.aperture2.update(dt);
    }

    // Subtle crank sparks & mechanical tick when rotating with momentum
    if (Math.abs(this.aperture.angularVelocity) > 1.2 && Math.random() < 0.35) {
      const crankR = this.aperture.baseRadius + 32;
      const px = this.cx + Math.cos(this.aperture.angle) * crankR;
      const py = this.cy + Math.sin(this.aperture.angle) * crankR;
      this.particles.push(
        new Particle(px, py, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, "#fbbf24", 2, 0.28)
      );
      if (Math.random() < 0.25) this.sound.crankTick();
    }

    // Silhouette target alignment lock-in (requires alignment + sufficient momentum)
    const dualOffset = this.getDualOffset();
    const activeApertures = this.level >= 2 ? [
      { ap: this.aperture, x: this.cx - dualOffset, y: this.cy },
      { ap: this.aperture2, x: this.cx + dualOffset, y: this.cy }
    ] : [
      { ap: this.aperture, x: this.cx, y: this.cy }
    ];

    const reqSharpness = this.level >= 2 ? 0.88 : 0.85;
    const reqMomentum = this.level >= 2 ? 40 : 35;
    const lockRate = this.level >= 2 ? 1.45 : 1.6;

    for (const item of activeApertures) {
      const ap = item.ap;
      if (this.level >= 2 && ap.captured) continue;
      const sharpness = ap.getSilhouetteSharpness(1);
      if (sharpness >= reqSharpness && ap.openAmount > 0.4 && ap.momentum >= reqMomentum) {
        ap.alignmentLockProgress = Math.min(1, ap.alignmentLockProgress + dt * lockRate);
        if (ap.alignmentLockProgress >= 1) {
          ap.alignmentLockProgress = 0;
          ap.captured = true;
          this.captures += 1;
          this.sound.capture(this.multiplier + 2);
          const pts = 100 * this.multiplier;
          this.score += pts;
          this.alignmentProgress += this.level === 1 ? 100 : 50;
          this.lightRemaining = Math.min(this.maxLightTime, this.lightRemaining + 6);
          this.shockwaves.push(new Shockwave(item.x, item.y, 150, "#2dd4bf", 4));
          this.shockwaves.push(new Shockwave(item.x, item.y, 210, "#fbbf24", 2.5));
          this.spawnBurst(item.x, item.y, "#fbbf24", 24);
          this.showCaptureNotification(`SILHOUETTE CAPTURED! +${pts}`);

          const allCaptured = this.level === 1 || (this.aperture.captured && this.aperture2.captured);
          if (allCaptured) {
            this.sound.pulse();
            this.shockwaves.push(new Shockwave(this.cx, this.cy, 220, "#fbbf24", 5));
            if (this.level === 1) {
              this.showVictory();
              return;
            }
            this.showFinalVictory();
            return;
          }
        }
      } else {
        ap.alignmentLockProgress = Math.max(0, ap.alignmentLockProgress - dt * 2.2);
      }
    }

    this.updateHUD();

    // Interactive Level 1 tutorial progression (one instruction at a time)
    if (this.level === 1) {
      this.tutorialTimer += dt;
      if (this.tutorialStep === 0 && this.aperture.interactionGlow > 0.2) {
        this.tutorialStep = 1;
        this.tutorialTimer = 0;
      } else if (this.tutorialStep === 1 && this.aperture.momentum >= 35) {
        this.tutorialStep = 2;
        this.tutorialTimer = 0;
      } else if (this.tutorialStep === 2 && (this.windState === "GUST" || this.tutorialTimer >= 4.5)) {
        this.tutorialStep = 3;
        this.tutorialTimer = 0;
      }
    }

    // Spawn logic (Level 1 is a controlled tutorial room with no hazards)
    if (this.level > 1) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEntity();
        const interval = Math.max(0.28, 1.15 - this.elapsed * 0.012);
        this.spawnTimer = interval;
      }
    }

    const ringRadius = this.aperture.getCurrentRadius();

    for (const ent of this.entities) {
      if (ent.dead) continue;
      ent.update(dt);

      const dx = ent.x - this.cx;
      const dy = ent.y - this.cy;
      const dist = Math.hypot(dx, dy);
      const incomingAngle = Math.atan2(dy, dx);

      // Check ring interaction
      if (dist <= ringRadius + ent.radius && dist >= ringRadius - 14) {
        const inGate = this.aperture.isAngleInGate(incomingAngle);

        if (!inGate) {
          // Blocked/Crushed by shutter blades
          ent.dead = true;
          if (ent.type === "shard") {
            this.sound.crush();
            this.score += 15 * this.multiplier;
            this.pulseEnergy = Math.min(100, this.pulseEnergy + 8);
            this.spawnBurst(ent.x, ent.y, "#f43f5e", 14);
          } else {
            // Crushed a photon core
            this.multiplier = 1;
            this.spawnBurst(ent.x, ent.y, "#94a3b8", 8);
          }
          this.updateHUD();
        }
      } else if (dist <= 20) {
        // Reached the center core
        ent.dead = true;
        if (ent.type === "core") {
          this.sound.capture(this.multiplier);
          this.score += 50 * this.multiplier;
          this.multiplier = Math.min(12, this.multiplier + 1);
          this.pulseEnergy = Math.min(100, this.pulseEnergy + 14);
          this.alignmentProgress += 20;
          if (this.alignmentProgress >= 100) {
            this.alignmentProgress = 0;
            this.level += 1;
            this.sound.pulse();
          }
          this.shockwaves.push(new Shockwave(this.cx, this.cy, 95, "#38bdf8", 3));
          this.spawnBurst(this.cx, this.cy, "#38bdf8", 16);
        } else {
          this.sound.hit();
          this.integrity -= 20;
          this.multiplier = 1;
          this.screenShake = 12;
          this.shockwaves.push(new Shockwave(this.cx, this.cy, 110, "#f43f5e", 4));
          this.spawnBurst(this.cx, this.cy, "#f43f5e", 20);
          if (this.integrity <= 0) {
            this.integrity = 0;
            this.updateHUD();
            this.gameOver();
            return;
          }
        }
        this.updateHUD();
      }
    }

    this.entities = this.entities.filter((e) => !e.dead);

    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const s of this.shockwaves) s.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.life > 0);
  }

  drawGrid() {
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.04)";
    ctx.lineWidth = 1;
    const step = 48;

    for (let x = this.cx % step; x < this.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = this.cy % step; y < this.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }

  draw() {
    ctx.save();
    if (this.screenShake > 0) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(sx, sy);
    }

    this.environment.draw(ctx, this.width, this.height, this.level);

    // Light fading darkness overlay
    const lightRatio = clamp(this.lightRemaining / this.maxLightTime, 0, 1);
    const darkness = (1 - lightRatio) * 0.82;
    if (darkness > 0.01) {
      const darkGrad = ctx.createRadialGradient(this.cx, this.cy, 70, this.cx, this.cy, Math.max(this.width, this.height) * 0.65);
      darkGrad.addColorStop(0, `rgba(6, 9, 15, ${darkness * 0.35})`);
      darkGrad.addColorStop(1, `rgba(6, 9, 15, ${darkness})`);
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    for (const s of this.shockwaves) s.draw(ctx);
    for (const ent of this.entities) ent.draw(ctx);
    for (const p of this.particles) p.draw(ctx);

    if (this.level >= 2) {
      const dualOffset = this.getDualOffset();
      this.aperture.draw(ctx, this.cx - dualOffset, this.cy, this.pulseEnergy >= 100, 1);
      this.aperture2.draw(ctx, this.cx + dualOffset, this.cy, this.pulseEnergy >= 100, 1);
    } else {
      this.aperture.draw(ctx, this.cx, this.cy, this.pulseEnergy >= 100, this.level);
    }

    // Level 1: The First Aperture interactive tutorial (one instruction at a time)
    if (this.state === "PLAYING" && this.level === 1) {
      const steps = [
        "STEP 1/4: Rotate the aperture using your Mouse or ← / → Arrow keys.",
        "STEP 2/4: Keep rotating to build Crank Momentum above 35%.",
        "STEP 3/4: Watch the Wind Power meter — Wind Gusts (≈≈) boost your momentum!",
        "STEP 4/4: Align the aperture with the target silhouette to capture it!"
      ];
      const msg = steps[Math.min(this.tutorialStep, steps.length - 1)];

      ctx.save();
      ctx.font = "600 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(15, 21, 38, 0.85)";
      const textW = ctx.measureText(msg).width + 36;
      ctx.beginPath();
      ctx.roundRect(this.cx - textW / 2, this.height - 52, textW, 32, 16);
      ctx.fill();
      ctx.strokeStyle = "rgba(94, 234, 212, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.fillText(msg, this.cx, this.height - 31);
      ctx.restore();
    }

    // Lower control levers & rising water in Level 2+
    if (this.level >= 2) {
      this.drawLowerLeversAndWater(ctx);
    }

    ctx.restore();
  }

  drawLowerLeversAndWater(ctx) {
    const t = this.environment.time;
    const leverPositions = [this.width * 0.14, this.width * 0.86];

    // Draw lower brass control levers
    for (let i = 0; i < leverPositions.length; i++) {
      const lx = leverPositions[i];
      const ly = this.height * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.fillStyle = "#252c3d";
      ctx.strokeStyle = "#d9a05b";
      ctx.lineWidth = 2;
      ctx.fillRect(-22, 0, 44, 18);
      ctx.strokeRect(-22, 0, 44, 18);

      const tilt = Math.sin(t * 1.2 + i) * 0.35;
      ctx.rotate(tilt);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -46, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated rising water surface
    const maxWaterH = this.height * 0.34;
    const waterH = (clamp(this.waterLevel, 0, 100) / 100) * maxWaterH;
    const baseY = this.height - waterH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, baseY, 0, this.height);
    waterGrad.addColorStop(0, "rgba(45, 212, 191, 0.38)");
    waterGrad.addColorStop(0.35, "rgba(14, 116, 144, 0.55)");
    waterGrad.addColorStop(1, "rgba(12, 74, 110, 0.78)");
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Foam crest highlight
    ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= this.width; x += 24) {
      const wave1 = Math.sin(x * 0.018 + t * 2.2) * 5;
      const wave2 = Math.cos(x * 0.032 - t * 1.6) * 3;
      if (x === 0) ctx.moveTo(x, baseY + wave1 + wave2);
      else ctx.lineTo(x, baseY + wave1 + wave2);
    }
    ctx.stroke();
    ctx.restore();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.draw();

    requestAnimationFrame((t) => this.loop(t));
  }
}

// Initialize game on load
window.addEventListener("DOMContentLoaded", () => {
  new Game();
});
