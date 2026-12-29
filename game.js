(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const hud = document.getElementById("hud");
  const startOverlay = document.getElementById("startOverlay");
  const pausedOverlay = document.getElementById("pausedOverlay");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const victoryOverlay = document.getElementById("victoryOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");

  const startBtn = document.getElementById("startBtn");
  const tutorialBtn = document.getElementById("tutorialBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");
  const nextWaveBtn = document.getElementById("nextWaveBtn");
  const victoryRestartBtn = document.getElementById("victoryRestartBtn");
  const victoryMenuBtn = document.getElementById("victoryMenuBtn");
  const restartBtn = document.getElementById("restartBtn");
  const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");

  const scoreEl = document.getElementById("scoreValue");
  const waveEl = document.getElementById("waveValue");
  const comboEl = document.getElementById("comboValue");
  const timerEl = document.getElementById("timerValue");
  const windEl = document.getElementById("windValue");
  const healthBar = document.getElementById("healthBar");
  const apertureBar = document.getElementById("apertureBar");
  const clearedWaveEl = document.getElementById("clearedWave");
  const levelScoreEl = document.getElementById("levelScore");
  const victoryScoreEl = document.getElementById("victoryScore");
  const victoryWaveEl = document.getElementById("victoryWave");
  const finalScoreEl = document.getElementById("finalScore");
  const finalWaveEl = document.getElementById("finalWave");

  // Responsive Canvas State
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (player) {
      player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
      player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));
    }
  }

  window.addEventListener("resize", resizeCanvas);

  // Input State
  const keys = new Set();
  const mouse = { x: width / 2, y: height / 2, down: false, rightDown: false };

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return; // Prevent duplicate event handling on key hold

    const code = e.code;
    keys.add(code);

    if (code === "Space") {
      e.preventDefault();
      if (state.current === GameState.PLAYING && player && player.fireCooldown <= 0 && !isPlayerSubmerged()) {
        triggerCapture();
      }
    } else if (code === "KeyP" || code === "Escape") {
      if (state.current === GameState.PLAYING) {
        setState(GameState.PAUSED);
      } else if (state.current === GameState.PAUSED) {
        setState(GameState.PLAYING);
      }
    } else if (code === "KeyR") {
      if (
        state.current === GameState.PLAYING ||
        state.current === GameState.PAUSED ||
        state.current === GameState.LEVEL_COMPLETE ||
        state.current === GameState.GAME_OVER
      ) {
        resetGame();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });

  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) mouse.rightDown = true;
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.rightDown = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Touch support
  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 0) {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.touches[0].clientX - rect.left;
        mouse.y = e.touches[0].clientY - rect.top;
        mouse.down = true;
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.touches[0].clientX - rect.left;
        mouse.y = e.touches[0].clientY - rect.top;
      }
    },
    { passive: true }
  );

  canvas.addEventListener("touchend", () => {
    mouse.down = false;
  });

  // Game States
  const GameState = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    VICTORY: "VICTORY",
    GAME_OVER: "GAME_OVER",
  });

  // Game State
  const state = {
    current: GameState.MENU,
    score: 0,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    timeRemaining: 85,
    maxTime: 85,
    windPhase: "GUST",
    windTimer: 8,
    waterLevel: 0,
    displayWaterLevel: 0,
    waterTimer: 20,
    waterWavePhase: 0,
    outcomeTriggered: false,
    isTutorial: false,
    shake: 0,
    spawnTimer: 0,
    enemiesToSpawn: 0,
    lastTime: 0,
  };

  function setState(nextState) {
    state.current = nextState;

    startOverlay.classList.add("hidden");
    pausedOverlay.classList.add("hidden");
    levelCompleteOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hud.classList.add("hidden");

    if (nextState === GameState.MENU) {
      player = null;
      bullets = [];
      enemies = [];
      particles = [];
      startOverlay.classList.remove("hidden");
    } else if (nextState === GameState.PLAYING) {
      hud.classList.remove("hidden");
    } else if (nextState === GameState.PAUSED) {
      hud.classList.remove("hidden");
      pausedOverlay.classList.remove("hidden");
    } else if (nextState === GameState.LEVEL_COMPLETE) {
      hud.classList.remove("hidden");
      clearedWaveEl.textContent = state.wave;
      levelScoreEl.textContent = state.score.toLocaleString();
      levelCompleteOverlay.classList.remove("hidden");
    } else if (nextState === GameState.VICTORY) {
      victoryScoreEl.textContent = state.score.toLocaleString();
      victoryWaveEl.textContent = state.wave;
      victoryOverlay.classList.remove("hidden");
    } else if (nextState === GameState.GAME_OVER) {
      finalScoreEl.textContent = state.score.toLocaleString();
      finalWaveEl.textContent = state.wave;
      gameOverOverlay.classList.remove("hidden");
    }
  }

  let player = null;
  let bullets = [];
  let enemies = [];
  let targets = [];
  let particles = [];
  let windParticles = [];
  let captureRings = [];
  let feedbackPopup = null;

  function createPlayer() {
    return {
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      angle: 0,
      crankVelocity: 0,
      irisOpen: 0.5,
      apertureSpread: 0.65,
      health: 100,
      maxHealth: 100,
      apertureEnergy: 100,
      maxApertureEnergy: 100,
      fireCooldown: 0,
      focusing: false,
      invulnTimer: 0,
    };
  }

  function spawnLevelTargets(wave) {
    targets = [];
    const count = wave === 1 ? 1 : 2;
    const minDist = 130;

    for (let i = 0; i < count; i++) {
      let tx = width * (count === 1 ? 0.5 : i === 0 ? 0.28 : 0.72);
      let ty = height * (count === 1 ? 0.28 : i === 0 ? 0.32 : 0.68);

      // Ensure target isn't overlapping player spawn
      if (player && Math.hypot(tx - player.x, ty - player.y) < minDist) {
        ty = height * 0.22;
      }

      targets.push({
        x: tx,
        y: ty,
        radius: 26,
        requiredAperture: count === 1 ? 0.6 : i === 0 ? 0.3 : 0.8,
        captured: false,
      });
    }
  }

  function resetGame() {
    player = createPlayer();
    bullets = [];
    enemies = [];
    particles = [];
    state.score = 0;
    state.wave = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.timeRemaining = state.maxTime;
    state.windPhase = "GUST";
    state.windTimer = 8;
    state.waterLevel = 0;
    state.displayWaterLevel = 0;
    state.waterTimer = 20;
    state.waterWavePhase = 0;
    state.outcomeTriggered = false;
    state.shake = 0;
    state.enemiesToSpawn = 6;
    state.spawnTimer = 0.6;

    spawnLevelTargets(state.wave);
    // Update feedback popup
    if (feedbackPopup) {
      feedbackPopup.life -= deltaTime;
      if (feedbackPopup.life <= 0) {
        feedbackPopup = null;
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    updateHUD();
    setState(GameState.PLAYING);
  }

  function startTutorial() {
    player = createPlayer();
    bullets = [];
    enemies = [];
    particles = [];
    state.score = 0;
    state.wave = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.timeRemaining = 180; // Generous 3-minute tutorial timer
    state.maxTime = 180;
    state.windPhase = "GUST";
    state.windTimer = 8;
    state.waterLevel = 0;
    state.displayWaterLevel = 0;
    state.waterTimer = 999; // No rising water in tutorial
    state.waterWavePhase = 0;
    state.outcomeTriggered = false;
    state.isTutorial = true;
    state.shake = 0;
    state.enemiesToSpawn = 0;
    state.spawnTimer = 0;

    spawnLevelTargets(1); // One target for tutorial
    updateHUD();
    setState(GameState.PLAYING);
  }

  function startNextWave() {
    state.isTutorial = false;
    state.wave++;
    // Reset all level-specific variables for the new level
    state.maxTime = state.wave >= 2 ? 60 : 85;
    state.timeRemaining = state.maxTime;
    state.combo = 1;
    state.comboTimer = 0;
    state.windPhase = "GUST";
    state.windTimer = 8;
    state.waterLevel = 0;
    state.displayWaterLevel = 0;
    state.waterTimer = state.wave >= 2 ? 15 : 20;
    state.waterWavePhase = 0;
    state.enemiesToSpawn = 5 + state.wave * 3;
    state.spawnTimer = 0.8;
    state.outcomeTriggered = false;
    state.shake = 0;

    bullets = [];
    enemies = [];
    particles = [];
    feedbackPopup = null;
    player.crankVelocity = 0;
    player.health = Math.min(player.maxHealth, player.health + 20);

    spawnLevelTargets(state.wave);
    updateHUD();
    setState(GameState.PLAYING);
  }

    updateHUD();
    setState(GameState.PLAYING);
  }

  function triggerWin() {
    if (state.outcomeTriggered) return;
    state.outcomeTriggered = true;
    updateHUD();
    if (!state.isTutorial && state.wave >= 2) {
      setState(GameState.VICTORY);
    } else {
      setState(GameState.LEVEL_COMPLETE);
    }
  }

  function triggerLose() {
    if (state.outcomeTriggered) return;
    state.outcomeTriggered = true;
    updateHUD();
    setState(GameState.GAME_OVER);
  }

  function endGame() {
    triggerLose();
  }

  function updateHUD() {
    scoreEl.textContent = state.score.toLocaleString();
    waveEl.textContent = state.wave;
    comboEl.textContent = `x${state.combo}`;
    timerEl.textContent = `${Math.ceil(state.timeRemaining)}s`;
    windEl.textContent = state.windPhase;
    windEl.style.color = state.windPhase === "GUST" ? "#34d399" : "#fbbf24";
    healthBar.style.width = `${Math.max(0, (player.health / player.maxHealth) * 100)}%`;
    apertureBar.style.width = `${Math.max(0, (player.apertureEnergy / player.maxApertureEnergy) * 100)}%`;
  }

  function spawnParticles(x, y, color, count = 12, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnEnemy() {
    const margin = 40;
    const side = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;

    if (side === 0) {
      x = Math.random() * width;
      y = -margin;
    } else if (side === 1) {
      x = width + margin;
      y = Math.random() * height;
    } else if (side === 2) {
      x = Math.random() * width;
      y = height + margin;
    } else {
      x = -margin;
      y = Math.random() * height;
    }

    const roll = Math.random();
    let type = "chaser";
    let radius = 14;
    let hp = 1 + Math.floor(state.wave / 3);
    let speed = 95 + state.wave * 8;
    let color = "#f43f5e";

    if (roll > 0.75 && state.wave >= 2) {
      type = "tank";
      radius = 22;
      hp = 3 + Math.floor(state.wave / 2);
      speed = 60 + state.wave * 4;
      color = "#fb923c";
    } else if (roll > 0.5 && state.wave >= 2) {
      type = "dasher";
      radius = 11;
      hp = 1;
      speed = 155 + state.wave * 10;
      color = "#c084fc";
    }

    enemies.push({
      x,
      y,
      radius,
      hp,
      maxHp: hp,
      speed,
      color,
      type,
      angle: 0,
    });
  }

  function fireBullet(angle, speed = 640, power = 1, color = "#38bdf8") {
    const muzzleDist = player.radius + 10;
    bullets.push({
      x: player.x + Math.cos(angle) * muzzleDist,
      y: player.y + Math.sin(angle) * muzzleDist,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: power > 1 ? 6 : 4,
      power,
      color,
      life: 1.8,
    });
  }

  function isPlayerSubmerged() {
    if (!player || state.displayWaterLevel <= 0) return false;
    const waterSurfaceY = height - state.displayWaterLevel;
    return player.y + player.radius > waterSurfaceY;
  }

  function calculateFocus(target) {
    if (!player || !target) return 0;
    const diff = Math.abs(player.irisOpen - target.requiredAperture);
    return Math.round(Math.max(0, Math.min(100, 100 - diff * 200)));
  }

  function showFeedbackPopup(text, color) {
    feedbackPopup = {
      text,
      color,
      life: 1.2,
      maxLife: 1.2,
    };
  }

  function triggerCapture() {
    if (!player) return;
    const isFocused = player.apertureSpread < 0.45;
    fireBullet(player.angle, isFocused ? 860 : 640, isFocused ? 2 : 1, isFocused ? "#34d399" : "#38bdf8");
    player.fireCooldown = 0.14;

    // Check silhouette targets: allow capture only at focus >= 85 (separate capture per target)
    let capturedOne = false;
    let hasUncaptured = false;

    for (const t of targets) {
      if (t.captured) continue;
      hasUncaptured = true;
      const focus = calculateFocus(t);
      if (focus >= 85) {
        t.captured = true;
        capturedOne = true;
        state.score += 250 * state.combo;
        state.combo = Math.min(12, state.combo + 1);
        state.comboTimer = 2.6;
        spawnParticles(t.x, t.y, "#34d399", 18, 200);
        captureRings.push({ x: t.x, y: t.y, radius: t.radius, life: 0.55, maxLife: 0.55 });
        break; // Require separate capture per target lane
      }
    }

    if (capturedOne) {
      showFeedbackPopup("Target captured!", "#34d399");
    } else if (hasUncaptured) {
      showFeedbackPopup("Focus too low", "#f43f5e");
    }
  }

  // Background Workshop Gears
  const gears = [
    { nx: 0.15, ny: 0.22, radius: 95, teeth: 14, speed: 0.22, angle: 0, color: "rgba(56, 189, 248, 0.08)" },
    { nx: 0.27, ny: 0.34, radius: 58, teeth: 9, speed: -0.36, angle: 0.4, color: "rgba(148, 163, 184, 0.08)" },
    { nx: 0.82, ny: 0.2, radius: 120, teeth: 18, speed: -0.16, angle: 0.2, color: "rgba(148, 163, 184, 0.07)" },
    { nx: 0.72, ny: 0.38, radius: 64, teeth: 10, speed: 0.3, angle: 0.8, color: "rgba(251, 191, 36, 0.06)" },
    { nx: 0.18, ny: 0.78, radius: 110, teeth: 16, speed: -0.18, angle: 1.1, color: "rgba(148, 163, 184, 0.07)" },
    { nx: 0.85, ny: 0.82, radius: 85, teeth: 12, speed: 0.25, angle: 0.5, color: "rgba(56, 189, 248, 0.07)" },
  ];

  function update(deltaTime) {
    // Continuously animate workshop gears except when paused
    if (state.current !== GameState.PAUSED) {
      for (const g of gears) {
        g.angle += g.speed * deltaTime;
      }
    }

    // Gameplay updates only run during PLAYING
    if (state.current !== GameState.PLAYING) return;

    // 85-second countdown timer (Timeout lose condition)
    state.timeRemaining = Math.max(0, state.timeRemaining - deltaTime);
    if (state.timeRemaining <= 0) {
      triggerLose();
      return;
    }

    // Win condition: all required silhouette targets captured
    if (targets.length > 0 && targets.every((t) => t.captured)) {
      triggerWin();
      return;
    }

    // Combo decay
    if (state.comboTimer > 0) {
      state.comboTimer -= deltaTime;
      if (state.comboTimer <= 0) {
        state.combo = 1;
      }
    }

    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - deltaTime * 28);
    }

    // Rising water every 20 seconds
    state.waterWavePhase += deltaTime * 2.4;
    state.waterTimer -= deltaTime;
    if (state.waterTimer <= 0) {
      state.waterTimer = 20;
      state.waterLevel = Math.min(height * 0.72, state.waterLevel + height * 0.18);
    }
    state.displayWaterLevel += (state.waterLevel - state.displayWaterLevel) * Math.min(1, deltaTime * 3);

    const submerged = isPlayerSubmerged();

    // Mechanical failure lose condition: full water submersion
    if (state.displayWaterLevel >= height * 0.7) {
      triggerLose();
      return;
    }

    // Alternating wind GUST / LULL phases
    state.windTimer -= deltaTime;
    if (state.windTimer <= 0) {
      state.windPhase = state.windPhase === "GUST" ? "LULL" : "GUST";
      state.windTimer = 8;
    }

    // A / D for mechanical crank with momentum (stronger wind lulls in Level 2+)
    const isGust = state.windPhase === "GUST";
    const hardLull = !isGust && state.wave >= 2;
    const crankAccel = isGust ? 10.5 * 1.45 : hardLull ? 10.5 * 0.45 : 10.5 * 0.65;
    const maxCrankSpeed = isGust ? 7.5 : hardLull ? 4.0 : 5.0;
    const crankFriction = isGust ? 0.94 : hardLull ? 0.78 : 0.85;
    let cranking = false;

    if (keys.has("KeyA") || keys.has("ArrowLeft")) {
      player.crankVelocity -= crankAccel * deltaTime;
      cranking = true;
    }
    if (keys.has("KeyD") || keys.has("ArrowRight")) {
      player.crankVelocity += crankAccel * deltaTime;
      cranking = true;
    }

    // Clamp max angular momentum
    player.crankVelocity = Math.max(-maxCrankSpeed, Math.min(maxCrankSpeed, player.crankVelocity));

    // Gradually decrease momentum when player stops cranking
    if (!cranking) {
      player.crankVelocity *= Math.pow(crankFriction, deltaTime * 60);
      if (Math.abs(player.crankVelocity) < 0.01) {
        player.crankVelocity = 0;
      }
    }

    player.angle += player.crankVelocity * deltaTime;

    // W / S to open / close mechanical iris blades (disabled when submerged)
    const baseIrisSpeed = isGust ? 0.6 : 0.4;
    const crankBoost = Math.abs(player.crankVelocity) * 0.25;
    const irisSpeed = baseIrisSpeed + crankBoost;

    if (!submerged) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) {
        player.irisOpen += irisSpeed * deltaTime;
      }
      if (keys.has("KeyS") || keys.has("ArrowDown")) {
        player.irisOpen -= irisSpeed * deltaTime;
      }
    }

    // Enforce opening limits [0.0, 1.0]
    player.irisOpen = Math.max(0, Math.min(1, player.irisOpen));
    player.apertureSpread = 0.25 + player.irisOpen * 0.8;

    if (player.invulnTimer > 0) {
      player.invulnTimer -= deltaTime;
    }

    // Focus mode (Right click or Shift or narrow aperture)
    const wantsFocus = mouse.rightDown || keys.has("ShiftLeft") || keys.has("ShiftRight") || player.apertureSpread < 0.45;
    if (wantsFocus && player.apertureEnergy > 2) {
      player.focusing = true;
      player.apertureEnergy = Math.max(0, player.apertureEnergy - 22 * deltaTime);
    } else {
      player.focusing = false;
      player.apertureEnergy = Math.min(player.maxApertureEnergy, player.apertureEnergy + 14 * deltaTime);
    }

    // Firing (mouse click)
    player.fireCooldown -= deltaTime;
    if (mouse.down && player.fireCooldown <= 0) {
      triggerCapture();
    }

    // Wave spawning
    if (state.enemiesToSpawn > 0) {
      state.spawnTimer -= deltaTime;
      if (state.spawnTimer <= 0) {
        spawnEnemy();
        state.enemiesToSpawn--;
        state.spawnTimer = Math.max(0.25, 1.05 - state.wave * 0.06);
      }
    } else if (enemies.length === 0) {
      // Update feedback popup
    if (feedbackPopup) {
      feedbackPopup.life -= deltaTime;
      if (feedbackPopup.life <= 0) {
        feedbackPopup = null;
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    updateHUD();
      setState(GameState.LEVEL_COMPLETE);
      return;
    }

    // Update bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * deltaTime;
      b.y += b.vy * deltaTime;
      b.life -= deltaTime;

      if (b.life <= 0 || b.x < -50 || b.x > width + 50 || b.y < -50 || b.y > height + 50) {
        bullets.splice(i, 1);
      }
    }

    // Update enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      e.x += (dx / dist) * e.speed * deltaTime;
      e.y += (dy / dist) * e.speed * deltaTime;
      e.angle += deltaTime * 2.5;

      // Bullet collisions
      let destroyed = false;
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        const bDist = Math.hypot(b.x - e.x, b.y - e.y);
        if (bDist < e.radius + b.radius) {
          e.hp -= b.power;
          bullets.splice(j, 1);
          spawnParticles(b.x, b.y, e.color, 6, 120);

          if (e.hp <= 0) {
            destroyed = true;
            state.combo = Math.min(12, state.combo + 1);
            state.comboTimer = 2.6;
            state.score += 100 * state.combo;
            state.shake = Math.min(10, state.shake + 3);
            spawnParticles(e.x, e.y, e.color, 16, 220);
            enemies.splice(i, 1);
            break;
          }
        }
      }
      if (destroyed) continue;

      // Player collision
      if (dist < e.radius + player.radius && player.invulnTimer <= 0) {
        player.health -= 20;
        player.invulnTimer = 0.6;
        state.combo = 1;
        state.shake = 12;
        spawnParticles(player.x, player.y, "#f43f5e", 20, 260);
        enemies.splice(i, 1);

        if (player.health <= 0) {
          player.health = 0;
          // Update feedback popup
    if (feedbackPopup) {
      feedbackPopup.life -= deltaTime;
      if (feedbackPopup.life <= 0) {
        feedbackPopup = null;
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    updateHUD();
          endGame();
          return;
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= deltaTime;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    // Update feedback popup
    if (feedbackPopup) {
      feedbackPopup.life -= deltaTime;
      if (feedbackPopup.life <= 0) {
        feedbackPopup = null;
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    // Update wind particles
    const windSpeed = state.windPhase === "GUST" ? 320 : 65;
    if (windParticles.length < (state.windPhase === "GUST" ? 36 : 16)) {
      windParticles.push({
        x: -20,
        y: Math.random() * height,
        len: state.windPhase === "GUST" ? 26 + Math.random() * 24 : 6 + Math.random() * 8,
        speed: windSpeed * (0.75 + Math.random() * 0.5),
        alpha: state.windPhase === "GUST" ? 0.25 + Math.random() * 0.25 : 0.12 + Math.random() * 0.15,
      });
    }
    for (let i = windParticles.length - 1; i >= 0; i--) {
      const wp = windParticles[i];
      wp.x += wp.speed * deltaTime;
      if (wp.x > width + 40) {
        windParticles.splice(i, 1);
      }
    }

    // Update capture shockwave rings
    for (let i = captureRings.length - 1; i >= 0; i--) {
      const cr = captureRings[i];
      cr.radius += 160 * deltaTime;
      cr.life -= deltaTime;
      if (cr.life <= 0) {
        captureRings.splice(i, 1);
      }
    }

    updateHUD();
  }

  function drawGear(x, y, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2;

    const outerR = radius + 10;
    const innerR = radius;
    const step = (Math.PI * 2) / teeth;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.25;
      const a2 = a0 + step * 0.5;
      const a3 = a0 + step * 0.75;

      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);

      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner rim & spokes
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    for (let s = 0; s < 4; s++) {
      const sa = (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * (radius * 0.24), Math.sin(sa) * (radius * 0.24));
      ctx.lineTo(Math.cos(sa) * (radius * 0.68), Math.sin(sa) * (radius * 0.68));
      ctx.stroke();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // Draw animated rising water
    if (state.displayWaterLevel > 1) {
      const waterY = height - state.displayWaterLevel;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 24) {
        const wave = Math.sin(x * 0.02 + state.waterWavePhase) * 6;
        ctx.lineTo(x, waterY + wave);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = "rgba(14, 165, 233, 0.24)";
      ctx.fill();

      ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (isPlayerSubmerged() && state.current === GameState.PLAYING) {
        ctx.fillStyle = "#f43f5e";
        ctx.font = "800 14px Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LOWER CONTROLS SUBMERGED", width * 0.5, Math.max(80, waterY - 14));
      }
      ctx.restore();
    }

    // Gradually fade light as countdown timer decreases
    if (state.current === GameState.PLAYING || state.current === GameState.PAUSED) {
      const lightRatio = Math.max(0, Math.min(1, state.timeRemaining / state.maxTime));
      const darknessAlpha = (1 - lightRatio) * 0.82;
      if (darknessAlpha > 0.01) {
        ctx.fillStyle = `rgba(3, 5, 12, ${darknessAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // Draw tutorial room instructions
    if (state.isTutorial && state.current === GameState.PLAYING) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      ctx.lineWidth = 1.5;
      const boxW = Math.min(460, width - 32);
      const boxX = (width - boxW) * 0.5;
      const boxY = height - 110;
      ctx.fillRect(boxX, boxY, boxW, 82);
      ctx.strokeRect(boxX, boxY, boxW, 82);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "800 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TUTORIAL ROOM", width * 0.5, boxY + 24);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.fillText("A / D: Crank   •   W / S: Open / Close Aperture", width * 0.5, boxY + 46);
      ctx.fillText("Align Focus ≥ 85, then press SPACE to capture the target", width * 0.5, boxY + 66);
      ctx.restore();
    }

    // Draw capture feedback popup
    if (feedbackPopup) {
      const alpha = Math.min(1, feedbackPopup.life / (feedbackPopup.maxLife * 0.4));
      const yOffset = (1 - feedbackPopup.life / feedbackPopup.maxLife) * 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = "800 22px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = feedbackPopup.color;
      ctx.shadowColor = feedbackPopup.color;
      ctx.shadowBlur = 14;
      ctx.fillText(feedbackPopup.text, width * 0.5, height * 0.22 - yOffset);
      ctx.restore();
    }
  }

  function drawWorkshopBackground() {
    // Dark metallic workshop base
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.75
    );
    grad.addColorStop(0, "#0d1526");
    grad.addColorStop(1, "#05070f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle blueprint / workshop plate grid
    const step = 48;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Animated mechanical gears
    for (const g of gears) {
      drawGear(g.nx * width, g.ny * height, g.radius, g.teeth, g.angle, g.color);
    }
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    drawWorkshopBackground();

    // Draw independent target lanes in Level 2+
    if (targets.length === 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      for (const t of targets) {
        ctx.beginPath();
        ctx.moveTo(t.x, 70);
        ctx.lineTo(t.x, height - 40);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw silhouette targets
    for (const t of targets) {
      const focus = calculateFocus(t);
      const canCapture = focus >= 85;
      ctx.save();
      ctx.translate(t.x, t.y);

      if (t.captured) {
        ctx.strokeStyle = "#34d399";
        ctx.fillStyle = "rgba(52, 211, 153, 0.18)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = canCapture ? "#34d399" : "#fbbf24";
        ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner required-aperture silhouette ring
        const innerR = Math.max(4, t.radius * t.requiredAperture);
        ctx.strokeStyle = canCapture ? "rgba(52, 211, 153, 0.85)" : "rgba(251, 191, 36, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.stroke();

        // Display 0-100 focus readout
        ctx.fillStyle = canCapture ? "#34d399" : "#e2e8f0";
        ctx.font = "bold 12px Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`FOCUS ${focus}`, 0, t.radius + 16);
      }

      ctx.restore();
    }

    // Draw wind particles
    ctx.save();
    ctx.strokeStyle = state.windPhase === "GUST" ? "#38bdf8" : "#94a3b8";
    ctx.lineWidth = 1.5;
    for (const wp of windParticles) {
      ctx.globalAlpha = wp.alpha;
      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y);
      ctx.lineTo(wp.x + wp.len, wp.y);
      ctx.stroke();
    }
    ctx.restore();

    // Draw capture shockwave rings
    for (const cr of captureRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, cr.life / cr.maxLife);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#34d399";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cr.x, cr.y, cr.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw bullets
    for (const b of bullets) {
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Draw enemies
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.strokeStyle = e.color;
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 10;

      const sides = e.type === "tank" ? 6 : e.type === "dasher" ? 3 : 4;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw player & kinetic aperture
    if (player) {
      ctx.save();
      ctx.translate(player.x, player.y);

      const blink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;
      if (!blink) {
        // Outer aperture arc
        const arcSpread = player.apertureSpread;
        ctx.strokeStyle = player.focusing ? "#34d399" : "#38bdf8";
        ctx.lineWidth = 4;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 9, player.angle - arcSpread, player.angle + arcSpread);
        ctx.stroke();

        // Mechanical crank arm & handle
        ctx.save();
        ctx.rotate(player.angle);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(player.radius + 14, 0);
        ctx.stroke();

        // Crank handle grip
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(player.radius + 14, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Core
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(0, 0, player.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();

        // Animated mechanical iris blades
        const bladeCount = 8;
        const irisRadius = player.radius + 4;
        const bladePivotAngle = (1 - player.irisOpen) * 0.95;

        ctx.save();
        for (let b = 0; b < bladeCount; b++) {
          const baseA = (b / bladeCount) * Math.PI * 2;
          ctx.save();
          ctx.rotate(baseA);
          ctx.translate(irisRadius, 0);
          ctx.rotate(bladePivotAngle);

          ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
          ctx.strokeStyle = player.focusing ? "#34d399" : "#64748b";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -4);
          ctx.lineTo(-irisRadius * (0.95 - player.irisOpen * 0.45), 6);
          ctx.lineTo(-irisRadius * 0.35, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Outer core ring
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    // Draw animated rising water
    if (state.displayWaterLevel > 1) {
      const waterY = height - state.displayWaterLevel;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 24) {
        const wave = Math.sin(x * 0.02 + state.waterWavePhase) * 6;
        ctx.lineTo(x, waterY + wave);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = "rgba(14, 165, 233, 0.24)";
      ctx.fill();

      ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (isPlayerSubmerged() && state.current === GameState.PLAYING) {
        ctx.fillStyle = "#f43f5e";
        ctx.font = "800 14px Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LOWER CONTROLS SUBMERGED", width * 0.5, Math.max(80, waterY - 14));
      }
      ctx.restore();
    }

    // Gradually fade light as countdown timer decreases
    if (state.current === GameState.PLAYING || state.current === GameState.PAUSED) {
      const lightRatio = Math.max(0, Math.min(1, state.timeRemaining / state.maxTime));
      const darknessAlpha = (1 - lightRatio) * 0.82;
      if (darknessAlpha > 0.01) {
        ctx.fillStyle = `rgba(3, 5, 12, ${darknessAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // Draw tutorial room instructions
    if (state.isTutorial && state.current === GameState.PLAYING) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      ctx.lineWidth = 1.5;
      const boxW = Math.min(460, width - 32);
      const boxX = (width - boxW) * 0.5;
      const boxY = height - 110;
      ctx.fillRect(boxX, boxY, boxW, 82);
      ctx.strokeRect(boxX, boxY, boxW, 82);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "800 13px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TUTORIAL ROOM", width * 0.5, boxY + 24);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 12px Segoe UI, system-ui, sans-serif";
      ctx.fillText("A / D: Crank   •   W / S: Open / Close Aperture", width * 0.5, boxY + 46);
      ctx.fillText("Align Focus ≥ 85, then press SPACE to capture the target", width * 0.5, boxY + 66);
      ctx.restore();
    }

    // Draw capture feedback popup
    if (feedbackPopup) {
      const alpha = Math.min(1, feedbackPopup.life / (feedbackPopup.maxLife * 0.4));
      const yOffset = (1 - feedbackPopup.life / feedbackPopup.maxLife) * 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = "800 22px Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = feedbackPopup.color;
      ctx.shadowColor = feedbackPopup.color;
      ctx.shadowBlur = 14;
      ctx.fillText(feedbackPopup.text, width * 0.5, height * 0.22 - yOffset);
      ctx.restore();
    }
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const deltaTime = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    update(deltaTime);
    render();
    requestAnimationFrame(loop);
  }

  startBtn.addEventListener("click", resetGame);
  tutorialBtn.addEventListener("click", startTutorial);
  resumeBtn.addEventListener("click", () => setState(GameState.PLAYING));
  pauseRestartBtn.addEventListener("click", resetGame);
  pauseMenuBtn.addEventListener("click", () => setState(GameState.MENU));
  nextWaveBtn.addEventListener("click", startNextWave);
  victoryRestartBtn.addEventListener("click", resetGame);
  victoryMenuBtn.addEventListener("click", () => setState(GameState.MENU));
  restartBtn.addEventListener("click", resetGame);
  gameOverMenuBtn.addEventListener("click", () => setState(GameState.MENU));

  // Initialize canvas, state, and start render loop
  resizeCanvas();
  setState(GameState.MENU);
  requestAnimationFrame(loop);
})();
