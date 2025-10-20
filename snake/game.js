"use strict";

(function () {
  // Constants
  const CELL_SIZE = 20;
  const COLS = 30;
  const ROWS = 30;
  const WIDTH = COLS * CELL_SIZE; // 600
  const HEIGHT = ROWS * CELL_SIZE; // 600

  const COLORS = {
    bg: "#0f172a",
    grid: "#1f2937",
    snake: "#22c55e",
    snakeHead: "#4ade80",
    food: "#ef4444",
  };

  const BASE_SPEED = 8; // ticks per second
  const MAX_SPEED = 20; // cap speed
  const BEST_SCORE_KEY = "snake:bestScore";

  // DOM elements
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const overlay = document.getElementById("overlay");
  const overlayText = document.getElementById("overlay-text");

  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const btnUp = document.getElementById("btn-up");
  const btnDown = document.getElementById("btn-down");
  const btnLeft = document.getElementById("btn-left");
  const btnRight = document.getElementById("btn-right");

  // Game state
  let snake = [];
  let snakeSet = new Set(); // for fast collision/placement
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 10, y: 10 };
  let score = 0;
  let best = 0;
  let state = "running"; // running | paused | over

  // Timing
  let speed = BASE_SPEED; // ticks per second
  let tickInterval = 1000 / speed; // ms per tick
  let acc = 0;
  let lastTime = 0;

  function clampSpeedByScore(score) {
    const extra = Math.floor(score / 5); // every 5 foods => +1 tps
    return Math.min(BASE_SPEED + extra, MAX_SPEED);
  }

  function resetGame() {
    snake = [
      { x: Math.floor(COLS / 2) + 1, y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2) - 1, y: Math.floor(ROWS / 2) },
    ];
    snakeSet = new Set(snake.map((s) => `${s.x}:${s.y}`));
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    speed = BASE_SPEED;
    tickInterval = 1000 / speed;
    acc = 0;
    lastTime = 0;
    state = "running";
    placeFood();
    updateScoreUI();
    setOverlay("", false);
    btnPause.textContent = "Pause";
  }

  function updateScoreUI() {
    scoreEl.textContent = `Score: ${score}`;
    bestEl.textContent = `Best: ${best}`;
  }

  function setOverlay(text, show) {
    overlayText.innerHTML = text;
    overlay.classList.toggle("hidden", !show);
  }

  function togglePause() {
    if (state === "over") return;
    if (state === "paused") {
      state = "running";
      btnPause.textContent = "Pause";
      setOverlay("", false);
    } else {
      state = "paused";
      btnPause.textContent = "Resume";
      setOverlay(
        `<h2>Paused</h2><p>Press Space to resume</p>`,
        true
      );
    }
  }

  function gameOver() {
    state = "over";
    btnPause.textContent = "Pause";
    const msg = `<h2>Game Over</h2><p>Score: <strong>${score}</strong></p><p>Press R to restart</p>`;
    setOverlay(msg, true);
  }

  function isOpposite(a, b) {
    return a.x === -b.x && a.y === -b.y;
  }

  function setDirection(dx, dy) {
    const wanted = { x: dx, y: dy };
    // Prevent 180° reversal in the same tick. Compare against both current and next direction
    if (isOpposite(wanted, dir) || isOpposite(wanted, nextDir)) return;
    nextDir = wanted;
  }

  function placeFood() {
    if (snake.length >= COLS * ROWS) {
      // No space left
      food = { x: -1, y: -1 };
      return;
    }
    let x, y, key;
    do {
      x = Math.floor(Math.random() * COLS);
      y = Math.floor(Math.random() * ROWS);
      key = `${x}:${y}`;
    } while (snakeSet.has(key));
    food = { x, y };
  }

  function update() {
    if (state !== "running") return;

    // Apply buffered direction at most once per tick
    dir = nextDir;

    const head = snake[0];
    const next = { x: head.x + dir.x, y: head.y + dir.y };

    // Wall collision
    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      gameOver();
      return;
    }

    const nextKey = `${next.x}:${next.y}`;

    const ate = next.x === food.x && next.y === food.y;

    if (!ate) {
      // Move tail
      const tail = snake.pop();
      snakeSet.delete(`${tail.x}:${tail.y}`);
    }

    // Self collision (after removing tail when not eating)
    if (snakeSet.has(nextKey)) {
      gameOver();
      return;
    }

    // Add new head
    snake.unshift(next);
    snakeSet.add(nextKey);

    if (ate) {
      score += 1;
      if (score > best) {
        best = score;
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(best));
        } catch (_) {}
      }
      // Update speed curve
      const newSpeed = clampSpeedByScore(score);
      if (newSpeed !== speed) {
        speed = newSpeed;
        tickInterval = 1000 / speed;
      }
      placeFood();
      updateScoreUI();
    }
  }

  function drawCell(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
  }

  function drawGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= COLS; x++) {
      ctx.moveTo(x * CELL_SIZE + 0.5, 0);
      ctx.lineTo(x * CELL_SIZE + 0.5, HEIGHT);
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.moveTo(0, y * CELL_SIZE + 0.5);
      ctx.lineTo(WIDTH, y * CELL_SIZE + 0.5);
    }
    ctx.stroke();
  }

  function draw() {
    // Background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Optional subtle grid
    drawGrid();

    // Food
    drawCell(food.x, food.y, COLORS.food);

    // Snake
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const isHead = i === 0;
      drawCell(seg.x, seg.y, isHead ? COLORS.snakeHead : COLORS.snake);
    }
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = timestamp - lastTime;
    lastTime = timestamp;

    acc += dt;
    while (acc >= tickInterval) {
      update();
      acc -= tickInterval;
    }

    draw();

    window.requestAnimationFrame(loop);
  }

  function init() {
    // Fixed internal canvas size
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    // Load best score
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      best = saved ? parseInt(saved, 10) || 0 : 0;
    } catch (_) {
      best = 0;
    }
    updateScoreUI();

    document.addEventListener("keydown", (e) => {
      const key = e.code || e.key;
      if (key === "ArrowUp" || key === "KeyW") {
        setDirection(0, -1);
        e.preventDefault();
      } else if (key === "ArrowDown" || key === "KeyS") {
        setDirection(0, 1);
        e.preventDefault();
      } else if (key === "ArrowLeft" || key === "KeyA") {
        setDirection(-1, 0);
        e.preventDefault();
      } else if (key === "ArrowRight" || key === "KeyD") {
        setDirection(1, 0);
        e.preventDefault();
      } else if (key === "Space") {
        togglePause();
        e.preventDefault();
      } else if (key === "KeyR") {
        resetGame();
        e.preventDefault();
      }
    });

    const bindDirBtn = (el, dx, dy) => {
      if (!el) return;
      const handler = (ev) => {
        setDirection(dx, dy);
        // Avoid scrolling/zooming on mobile
        if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
      };
      el.addEventListener("pointerdown", handler, { passive: false });
      el.addEventListener("click", handler, { passive: false });
    };

    bindDirBtn(btnUp, 0, -1);
    bindDirBtn(btnDown, 0, 1);
    bindDirBtn(btnLeft, -1, 0);
    bindDirBtn(btnRight, 1, 0);

    btnPause.addEventListener("click", () => togglePause());
    btnRestart.addEventListener("click", () => resetGame());

    resetGame();
    requestAnimationFrame(loop);
  }

  // Start
  init();
})();
