(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const game = document.body.dataset.game;
  const W = 800;
  const H = 450;
  const overlay = document.getElementById("gameOverlay");
  const startButton = document.getElementById("startButton");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const input = { left: false, right: false, fire: false, jump: false };
  let active = false;
  let score = 0;
  let lastTime = 0;
  let elapsed = 0;
  let state;
  let stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    size: Math.random() * 2 + 0.5,
    speed: Math.random() * 28 + 12
  }));

  function resizeCanvas() {
    const ratio = window.innerWidth < 576 ? 4 / 3 : 16 / 9;
    const cssWidth = canvas.clientWidth || 800;
    canvas.style.height = `${cssWidth / ratio}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssWidth / ratio * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    if (!active) draw();
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function updateScore(value) {
    score = value;
    setText("score", Math.floor(score));
  }

  function showOverlay(title, text, button) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startButton.textContent = button;
    overlay.hidden = false;
  }

  function bestScore() {
    return Number(localStorage.getItem(`webgametitle-best-${game}`) || 0);
  }

  function saveBest(value) {
    const best = Math.max(bestScore(), Math.floor(value));
    localStorage.setItem(`webgametitle-best-${game}`, String(best));
    setText("best", best);
  }

  function startGame() {
    active = true;
    elapsed = 0;
    updateScore(0);
    input.left = input.right = input.fire = input.jump = false;
    if (game === "space") {
      state = { playerX: W / 2, bullets: [], enemies: [], spawn: 0.5, shot: 0, lives: 3, invulnerable: 0 };
      setText("lives", "♥ ♥ ♥");
    } else if (game === "target") {
      state = { targets: [], spawn: 0, timeLeft: 30, misses: 0 };
      setText("timer", "30");
    } else {
      state = { lane: 1, jumpY: 0, jumpV: 0, obstacles: [], spawn: 1.2, hits: 0, ghostX: 75, speed: 270 };
      setText("timer", "0");
    }
    overlay.hidden = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function endGame() {
    active = false;
    saveBest(score);
    if (game === "space") {
      showOverlay("ยานเสียหาย!", `คุณทำคะแนนได้ ${Math.floor(score)} คะแนน`, "เล่นอีกครั้ง");
    } else if (game === "target") {
      showOverlay("หมดเวลา!", `คุณยิงโดน ${Math.floor(score)} เป้า`, "เล่นอีกครั้ง");
    } else {
      showOverlay("ผีจับได้แล้ว!", `คุณวิ่งได้ ${Math.floor(score)} เมตร`, "วิ่งอีกครั้ง");
    }
    draw();
  }

  function loop(now) {
    if (!active) return;
    const dt = Math.min((now - lastTime) / 1000, 0.04);
    lastTime = now;
    elapsed += dt;
    update(dt);
    draw();
    if (active) requestAnimationFrame(loop);
  }

  function update(dt) {
    stars.forEach((star) => {
      star.y += star.speed * dt;
      if (star.y > H) { star.y = 0; star.x = Math.random() * W; }
    });
    if (game === "space") updateSpace(dt);
    if (game === "target") updateTarget(dt);
    if (game === "ghost") updateGhost(dt);
  }

  function updateSpace(dt) {
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    state.playerX = Math.max(34, Math.min(W - 34, state.playerX + move * 390 * dt));
    state.shot -= dt;
    if (input.fire && state.shot <= 0) {
      state.bullets.push({ x: state.playerX, y: H - 65, speed: 530 });
      state.shot = 0.22;
    }
    state.spawn -= dt;
    if (state.spawn <= 0) {
      state.enemies.push({ x: 45 + Math.random() * (W - 90), y: -24, speed: 85 + Math.random() * 85, radius: 15 + Math.random() * 6 });
      state.spawn = Math.max(0.35, 1.05 - elapsed * 0.012);
    }
    state.bullets = state.bullets.filter((bullet) => {
      bullet.y -= bullet.speed * dt;
      return bullet.y > -10;
    });
    state.enemies.forEach((enemy) => {
      enemy.y += enemy.speed * dt;
      enemy.x += Math.sin(elapsed * 2 + enemy.y / 70) * 24 * dt;
    });
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const enemy = state.enemies[i];
      const hitIndex = state.bullets.findIndex((bullet) => Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < enemy.radius + 5);
      if (hitIndex !== -1) {
        state.bullets.splice(hitIndex, 1);
        state.enemies.splice(i, 1);
        updateScore(score + 10);
        continue;
      }
      if (enemy.y > H - 55 || (state.invulnerable <= 0 && Math.hypot(enemy.x - state.playerX, enemy.y - (H - 43)) < enemy.radius + 19)) {
        state.enemies.splice(i, 1);
        state.lives--;
        state.invulnerable = 1.1;
        setText("lives", `${"♥ ".repeat(Math.max(0, state.lives))}${"♡ ".repeat(3 - Math.max(0, state.lives))}`.trim());
        if (state.lives <= 0) { endGame(); return; }
      }
    }
    state.invulnerable = Math.max(0, state.invulnerable - dt);
  }

  function addTarget() {
    const radius = 20 + Math.random() * 12;
    state.targets.push({
      x: 60 + Math.random() * (W - 120),
      y: 55 + Math.random() * (H - 125),
      radius,
      vx: (Math.random() < 0.5 ? -1 : 1) * (75 + Math.random() * 100),
      vy: (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 75),
      life: 3.8
    });
  }

  function updateTarget(dt) {
    state.timeLeft -= dt;
    setText("timer", Math.max(0, Math.ceil(state.timeLeft)));
    state.spawn -= dt;
    if (state.spawn <= 0 && state.targets.length < 5) {
      addTarget();
      state.spawn = Math.max(0.35, 0.8 - elapsed * 0.008);
    }
    state.targets.forEach((target) => {
      target.x += target.vx * dt;
      target.y += target.vy * dt;
      target.life -= dt;
      if (target.x < target.radius || target.x > W - target.radius) target.vx *= -1;
      if (target.y < target.radius || target.y > H - target.radius) target.vy *= -1;
    });
    state.targets = state.targets.filter((target) => target.life > 0);
    if (state.timeLeft <= 0) endGame();
  }

  function updateGhost(dt) {
    if (input.left) { state.lane = Math.max(0, state.lane - 1); input.left = false; }
    if (input.right) { state.lane = Math.min(2, state.lane + 1); input.right = false; }
    if (input.jump && state.jumpY === 0) state.jumpV = 520;
    input.jump = false;
    state.jumpV -= 1180 * dt;
    state.jumpY += state.jumpV * dt;
    if (state.jumpY < 0) { state.jumpY = 0; state.jumpV = 0; }
    state.speed = Math.min(490, state.speed + 3 * dt);
    state.spawn -= dt;
    if (state.spawn <= 0) {
      const isGhost = Math.random() < 0.35;
      state.obstacles.push({ x: W + 35, lane: Math.floor(Math.random() * 3), type: isGhost ? "ghost" : "tomb", passed: false });
      state.spawn = Math.max(0.55, 1.4 - elapsed * 0.012) + Math.random() * 0.4;
    }
    state.obstacles.forEach((obstacle) => {
      obstacle.x -= state.speed * dt;
      if (!obstacle.passed && obstacle.x < 205) {
        obstacle.passed = true;
        const collision = obstacle.lane === state.lane && obstacle.x > 145;
        const jumped = state.jumpY > 34;
        if (collision && (obstacle.type === "ghost" || !jumped)) {
          state.hits++;
          state.ghostX = Math.min(175, state.ghostX + 30);
          if (state.hits >= 3) { endGame(); return; }
        } else if (!collision) {
          updateScore(score + 1);
        }
      }
    });
    state.obstacles = state.obstacles.filter((obstacle) => obstacle.x > -45);
    state.ghostX = Math.min(150, 75 + state.hits * 22 + elapsed * 1.2);
    setText("timer", Math.floor(elapsed));
  }

  function roundedRect(x, y, width, height, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    if (game === "ghost") {
      gradient.addColorStop(0, "#171b34");
      gradient.addColorStop(1, "#36324f");
    } else {
      gradient.addColorStop(0, "#101a34");
      gradient.addColorStop(1, "#1c2b4a");
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    if (game !== "ghost") {
      stars.forEach((star) => {
        ctx.fillStyle = `rgba(222,232,255,${0.35 + star.size / 4})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      });
    }
  }

  function drawSpace() {
    if (!state) return;
    state.enemies.forEach((enemy) => {
      ctx.fillStyle = "#ff6d7a";
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y + enemy.radius);
      ctx.lineTo(enemy.x - enemy.radius, enemy.y - enemy.radius * .7);
      ctx.lineTo(enemy.x, enemy.y - enemy.radius * .25);
      ctx.lineTo(enemy.x + enemy.radius, enemy.y - enemy.radius * .7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd1d5";
      ctx.fillRect(enemy.x - 3, enemy.y - 2, 6, 4);
    });
    ctx.fillStyle = "#8ff6ff";
    state.bullets.forEach((bullet) => roundedRect(bullet.x - 3, bullet.y - 10, 6, 18, 3, "#8ff6ff"));
    if (!(state.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0)) {
      ctx.fillStyle = "#72d7ff";
      ctx.beginPath();
      ctx.moveTo(state.playerX, H - 76);
      ctx.lineTo(state.playerX - 24, H - 26);
      ctx.lineTo(state.playerX, H - 36);
      ctx.lineTo(state.playerX + 24, H - 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff2a3";
      ctx.beginPath();
      ctx.moveTo(state.playerX - 8, H - 33);
      ctx.lineTo(state.playerX, H - 18 - Math.random() * 7);
      ctx.lineTo(state.playerX + 8, H - 33);
      ctx.fill();
    }
  }

  function drawTarget() {
    if (!state) return;
    state.targets.forEach((target) => {
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.fillStyle = "#f4f3ec";
      ctx.beginPath(); ctx.arc(0, 0, target.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fa646e";
      ctx.beginPath(); ctx.arc(0, 0, target.radius * .72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f4f3ec";
      ctx.beginPath(); ctx.arc(0, 0, target.radius * .43, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fa646e";
      ctx.beginPath(); ctx.arc(0, 0, target.radius * .19, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = "14px sans-serif";
    ctx.fillText("แตะเป้าเพื่อยิง", 20, H - 18);
  }

  function drawGhost() {
    const groundY = [225, 315, 405];
    ctx.fillStyle = "#39334d";
    ctx.fillRect(0, 205, W, H - 205);
    ctx.strokeStyle = "rgba(201,184,255,.16)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(0, groundY[i] + 24); ctx.lineTo(W, groundY[i] + 24); ctx.stroke();
    }
    ctx.fillStyle = "#55506c";
    for (let x = 25; x < W; x += 100) {
      ctx.fillRect(x - ((elapsed * state.speed) % 100), 200, 3, 10);
    }
    state.obstacles.forEach((obstacle) => {
      const y = groundY[obstacle.lane];
      if (obstacle.type === "tomb") {
        roundedRect(obstacle.x - 17, y - 40, 34, 42, 12, "#a9a0bb");
        ctx.fillStyle = "#6b647d"; ctx.fillRect(obstacle.x - 2, y - 31, 4, 18); ctx.fillRect(obstacle.x - 8, y - 25, 16, 4);
      } else {
        ctx.fillStyle = "#d6e6ff";
        ctx.beginPath(); ctx.arc(obstacle.x, y - 27, 21, Math.PI, 0); ctx.lineTo(obstacle.x + 21, y - 2);
        ctx.lineTo(obstacle.x + 10, y - 9); ctx.lineTo(obstacle.x, y - 2); ctx.lineTo(obstacle.x - 10, y - 9);
        ctx.lineTo(obstacle.x - 21, y - 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#343049"; ctx.fillRect(obstacle.x - 8, y - 30, 4, 6); ctx.fillRect(obstacle.x + 4, y - 30, 4, 6);
      }
    });
    const playerY = groundY[state.lane] - 34 - state.jumpY;
    roundedRect(155, playerY - 38, 34, 42, 12, "#75d9ff");
    ctx.fillStyle = "#18213c";
    ctx.beginPath(); ctx.arc(165, playerY - 24, 3, 0, Math.PI * 2); ctx.arc(178, playerY - 24, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffa86b";
    ctx.fillRect(157, playerY, 10, 12); ctx.fillRect(177, playerY, 10, 12);
    ctx.globalAlpha = .8;
    ctx.fillStyle = "#e0e9ff";
    ctx.beginPath(); ctx.arc(state.ghostX, groundY[state.lane] - 30, 24, Math.PI, 0); ctx.lineTo(state.ghostX + 24, groundY[state.lane]);
    ctx.lineTo(state.ghostX + 12, groundY[state.lane] - 8); ctx.lineTo(state.ghostX, groundY[state.lane]); ctx.lineTo(state.ghostX - 12, groundY[state.lane] - 8);
    ctx.lineTo(state.ghostX - 24, groundY[state.lane]); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#343049"; ctx.fillRect(state.ghostX - 8, groundY[state.lane] - 31, 4, 6); ctx.fillRect(state.ghostX + 4, groundY[state.lane] - 31, 4, 6);
    ctx.fillStyle = "#f7e9a1"; ctx.font = "16px sans-serif";
    ctx.fillText(`หัวใจ ${"♥".repeat(3 - state.hits)}${"♡".repeat(state.hits)}`, 20, 32);
  }

  function draw() {
    if (!ctx || !canvas.width) return;
    drawBackground();
    if (game === "space") drawSpace();
    if (game === "target") drawTarget();
    if (game === "ghost" && state) drawGhost();
    if (game === "ghost" && !state) {
      ctx.fillStyle = "#dce3f2"; ctx.font = "18px sans-serif"; ctx.fillText("วิ่งให้พ้นสุสาน...", 30, H - 30);
    }
  }

  function handleShot(event) {
    if (game !== "target" || !active) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * W;
    const y = (event.clientY - rect.top) / rect.height * H;
    const hit = state.targets.findIndex((target) => Math.hypot(x - target.x, y - target.y) <= target.radius);
    if (hit >= 0) {
      const target = state.targets.splice(hit, 1)[0];
      const distance = Math.hypot(x - target.x, y - target.y);
      updateScore(score + (distance < target.radius * .2 ? 3 : distance < target.radius * .5 ? 2 : 1));
    } else {
      state.misses++;
    }
  }

  const keyMap = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", " ": game === "ghost" ? "jump" : "fire", ArrowUp: "jump", w: "jump", W: "jump" };
  window.addEventListener("keydown", (event) => {
    const control = keyMap[event.key];
    if (control) {
      event.preventDefault();
      if (game === "ghost" && (control === "left" || control === "right")) {
        if (!event.repeat) input[control] = true;
      } else input[control] = true;
    }
    if (event.key === "Enter" && !active) startGame();
  });
  window.addEventListener("keyup", (event) => {
    const control = keyMap[event.key];
    if (control) input[control] = false;
  });
  canvas.addEventListener("pointerdown", handleShot);
  document.querySelectorAll("[data-control]").forEach((button) => {
    const control = button.dataset.control;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (game === "ghost" && (control === "left" || control === "right")) {
        input[control] = true;
      } else {
        input[control] = true;
      }
    });
    const release = () => { input[control] = false; };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
  });
  startButton.addEventListener("click", startGame);
  window.addEventListener("resize", resizeCanvas);
  setText("best", bestScore());
  resizeCanvas();
  draw();
})();
