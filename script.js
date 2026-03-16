const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const lengthEl = document.getElementById("length");
const effectEl = document.getElementById("effect");

const CELL = 20;
const COLS = canvas.width / CELL;
const ROWS = canvas.height / CELL;

const FruitType = {
  NORMAL: "normal",
  SPEED_UP: "speed_up",
  SLOW_DOWN: "slow_down",
  QUICK_GROW: "quick_grow",
  SHRINK: "shrink",
  INVERT: "invert",
};

const effectNames = {
  [FruitType.NORMAL]: "普通",
  [FruitType.SPEED_UP]: "加速",
  [FruitType.SLOW_DOWN]: "减速",
  [FruitType.QUICK_GROW]: "快速成长",
  [FruitType.SHRINK]: "缩短",
  [FruitType.INVERT]: "反向控制",
};

const colors = {
  background: "#0e111b",
  grid: "rgba(255,255,255,0.06)",
  snake: "#5ae1ff",
  snakeHead: "#a3f0ff",
  normalFruit: "#ff5f6d",
  speedUp: "#5fffb0",
  slowDown: "#5f7cff",
  quickGrow: "#b85cff",
  shrink: "#ffb45f",
  invert: "#ffd23f",
};

const bgCanvas = document.createElement("canvas");
bgCanvas.width = canvas.width;
bgCanvas.height = canvas.height;
const bgCtx = bgCanvas.getContext("2d");

const generateBackground = () => {
  const gradient = bgCtx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#0b0f1f");
  gradient.addColorStop(0.5, "#101a31");
  gradient.addColorStop(1, "#0e111b");
  bgCtx.fillStyle = gradient;
  bgCtx.fillRect(0, 0, canvas.width, canvas.height);

  // 轻微的星尘/背景噪点
  for (let i = 0; i < 160; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const size = Math.random() * 2 + 1;
    bgCtx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
    bgCtx.fillRect(x, y, size, size);
  }

  // 二倍细化的网格纹理，增加像素风层次
  bgCtx.strokeStyle = "rgba(255,255,255,0.05)";
  bgCtx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += CELL * 2) {
    bgCtx.beginPath();
    bgCtx.moveTo(x + 0.5, 0);
    bgCtx.lineTo(x + 0.5, canvas.height);
    bgCtx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += CELL * 2) {
    bgCtx.beginPath();
    bgCtx.moveTo(0, y + 0.5);
    bgCtx.lineTo(canvas.width, y + 0.5);
    bgCtx.stroke();
  }
};

let snake = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
let direction = { x: 1, y: 0 };
let nextDir = { ...direction };
let activeEffect = null;
let effectExpireAt = 0;
let paused = false;
let gameOver = false;
let deathStart = 0;

let baseTickMs = 200; // 更慢的基础速度，适合休闲体验
let tickMs = baseTickMs;
let lastTick = 0;

let score = 0;
let fruit = null;

let audioCtx = null;
let bgmGain = null;
let bgmTimer = null;
let bgmStarted = false;
let bgmPatternIndex = 0;
let bgmNoteIndex = 0;

// 参考“星际穿越”风格主题：反复循环的管风琴/钟琴动机 + 转调变化
const bgmPatterns = [
  [
    { freq: 261.63, dur: 280 },
    { freq: 311.13, dur: 280 },
    { freq: 369.99, dur: 280 },
    { freq: 329.63, dur: 280 },
    { freq: 261.63, dur: 280 },
    { freq: 311.13, dur: 280 },
    { freq: 369.99, dur: 280 },
    { freq: 196.00, dur: 560 },
  ],
  [
    { freq: 196.00, dur: 220 },
    { freq: 246.94, dur: 220 },
    { freq: 293.66, dur: 220 },
    { freq: 246.94, dur: 220 },
    { freq: 196.00, dur: 220 },
    { freq: 246.94, dur: 220 },
    { freq: 293.66, dur: 220 },
    { freq: 329.63, dur: 440 },
  ],
  [
    { freq: 329.63, dur: 200 },
    { freq: 349.23, dur: 200 },
    { freq: 392.00, dur: 200 },
    { freq: 349.23, dur: 200 },
    { freq: 329.63, dur: 200 },
    { freq: 293.66, dur: 200 },
    { freq: 261.63, dur: 400 },
  ],
];

const startBgm = (forceReset = false) => {
  if (bgmStarted && !forceReset) return;
  bgmStarted = true;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0.1;
    bgmGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }

  if (forceReset) {
    bgmPatternIndex = 0;
    bgmNoteIndex = 0;
  }

  const playNext = () => {
    if (!bgmStarted) return;

    const pattern = bgmPatterns[bgmPatternIndex];
    const note = pattern[bgmNoteIndex];

    const osc = audioCtx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = note.freq;

    // 2nd voice for变化感
    const harmony = audioCtx.createOscillator();
    harmony.type = "square";
    harmony.frequency.value = note.freq * (Math.random() < 0.35 ? 1.5 : 2);

    const now = audioCtx.currentTime;
    const envelope = bgmGain.gain;
    envelope.cancelScheduledValues(now);
    envelope.setValueAtTime(0, now);
    envelope.linearRampToValueAtTime(0.12, now + 0.02);
    envelope.linearRampToValueAtTime(0.0, now + note.dur / 1000);

    osc.connect(bgmGain);
    harmony.connect(bgmGain);

    osc.start(now);
    harmony.start(now);
    osc.stop(now + note.dur / 1000);
    harmony.stop(now + note.dur / 1000);

    bgmNoteIndex += 1;
    if (bgmNoteIndex >= pattern.length) {
      bgmNoteIndex = 0;
      bgmPatternIndex = (bgmPatternIndex + 1 + Math.floor(Math.random() * 2)) % bgmPatterns.length;
    }

    bgmTimer = setTimeout(playNext, note.dur);
  };

  playNext();
};

const stopBgm = () => {
  bgmStarted = false;
  if (bgmTimer) {
    clearTimeout(bgmTimer);
    bgmTimer = null;
  }
};

const rng = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const wrap = (val, max) => (val + max) % max;

const hexToRgb = (hex) => {
  const sanitized = hex.replace("#", "");
  const bigint = parseInt(sanitized, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
};

const rgba = (hex, alpha) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

const randomPosition = () => {
  const position = { x: rng(0, COLS - 1), y: rng(0, ROWS - 1) };
  // Avoid spawning inside the snake
  if (snake.some((p) => p.x === position.x && p.y === position.y)) {
    return randomPosition();
  }
  return position;
};

const randomFruitType = () => {
  const roll = Math.random();
  if (roll < 0.55) return FruitType.NORMAL;
  if (roll < 0.7) return FruitType.SPEED_UP;
  if (roll < 0.82) return FruitType.SLOW_DOWN;
  if (roll < 0.9) return FruitType.QUICK_GROW;
  if (roll < 0.95) return FruitType.SHRINK;
  return FruitType.INVERT;
};

const spawnFruit = () => {
  fruit = {
    pos: randomPosition(),
    type: randomFruitType(),
  };
};

const setEffect = (type) => {
  activeEffect = type;
  effectExpireAt = performance.now() + 4500;
  effectEl.textContent = effectNames[type] || "无";
};

const clearEffect = () => {
  activeEffect = null;
  effectExpireAt = 0;
  effectEl.textContent = "无";
};

const triggerDeath = () => {
  gameOver = true;
  deathStart = performance.now();
  paused = true;
};

const reset = () => {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  direction = { x: 1, y: 0 };
  nextDir = { ...direction };
  paused = false;
  gameOver = false;
  score = 0;
  tickMs = baseTickMs;
  clearEffect();
  generateBackground();
  spawnFruit();
  updateUI();
  startBgm(true);
};

const updateUI = () => {
  scoreEl.textContent = score;
  speedEl.textContent = Math.max(1, Math.round(200 / tickMs));
  lengthEl.textContent = snake.length;
};

const tick = (time) => {
  if (paused) {
    lastTick = time;
    draw();
    requestAnimationFrame(tick);
    return;
  }

  if (gameOver) {
    // 保持死亡动画更新
    draw();
    requestAnimationFrame(tick);
    return;
  }

  if (time - lastTick >= tickMs) {
    lastTick = time;
    direction = nextDir;

    if (activeEffect === FruitType.INVERT) {
      direction = { x: -direction.x, y: -direction.y };
    }

    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

    // 穿墙逻辑：从另一边出现
    head.x = wrap(head.x, COLS);
    head.y = wrap(head.y, ROWS);

    const hitSelf = snake.slice(1).some((p) => p.x === head.x && p.y === head.y);
    if (hitSelf) {
      triggerDeath();
      stopBgm();
      requestAnimationFrame(tick);
      return;
    }

    snake.unshift(head);

    const ateFruit = fruit && head.x === fruit.pos.x && head.y === fruit.pos.y;

    if (ateFruit) {
      const speedBonus = Math.max(0, Math.round((200 - tickMs) / 25));
      const lengthBonus = Math.round(snake.length * 0.3);
      score += 1 + speedBonus + lengthBonus;
      applyFruitEffect(fruit.type);
      spawnFruit();
    } else {
      snake.pop();
    }

    if (activeEffect && time >= effectExpireAt) {
      clearEffect();
    }

    updateUI();
  }

  draw();
  requestAnimationFrame(tick);
};

const applyFruitEffect = (type) => {
  switch (type) {
    case FruitType.NORMAL:
      // 仅加分并增长一格
      break;
    case FruitType.SPEED_UP:
      tickMs = Math.max(45, tickMs - 18);
      setEffect(type);
      break;
    case FruitType.SLOW_DOWN:
      tickMs = Math.min(220, tickMs + 24);
      setEffect(type);
      break;
    case FruitType.QUICK_GROW:
      for (let i = 0; i < 3; i++) {
        snake.push({ ...snake[snake.length - 1] });
      }
      setEffect(type);
      break;
    case FruitType.SHRINK:
      if (snake.length > 5) {
        snake.splice(-3, 3);
      }
      setEffect(type);
      break;
    case FruitType.INVERT:
      setEffect(type);
      break;
  }
};

const drawGrid = () => {
  ctx.drawImage(bgCanvas, 0, 0);

  // 稍微明显一点的网格，用于界限提示
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += CELL) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += CELL) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(canvas.width, y + 0.5);
    ctx.stroke();
  }
};

const drawSnake = () => {
  const tailPhase = Math.floor(performance.now() / 140);

  snake.forEach((segment, index) => {
    const x = segment.x * CELL;
    const y = segment.y * CELL;

    if (index === 0) {
      // 头部：带眼睛的可爱表情
      ctx.fillStyle = colors.snakeHead;
      ctx.fillRect(x, y, CELL, CELL);

      ctx.fillStyle = "#0b1a27";
      const eyeSize = 3;
      const eyeY = y + 4;
      ctx.fillRect(x + 4, eyeY, eyeSize, eyeSize);
      ctx.fillRect(x + CELL - 4 - eyeSize, eyeY, eyeSize, eyeSize);

      // 眼泪动画（游戏结束时）
      if (gameOver) {
        ctx.fillStyle = "rgba(97, 189, 255, 0.85)";
        ctx.fillRect(x + 5, y + 9, 2, 3);
        ctx.fillRect(x + CELL - 7, y + 9, 2, 3);
      }

      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(x + 3, y + 3, 4, 2);
    } else {
      const shade = 0.82 + 0.08 * (((tailPhase + index) % 2) === 0 ? 1 : -1);
      ctx.fillStyle = rgba(colors.snake, shade);
      ctx.fillRect(x, y, CELL, CELL);

      // 轻微阴影（底部）
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(x, y + CELL - 4, CELL, 3);
    }
  });
};

const drawFruit = () => {
  if (!fruit) return;

  const baseX = fruit.pos.x * CELL;
  const baseY = fruit.pos.y * CELL;
  const S = Math.floor(CELL / 5);

  const pixel = (x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(baseX + x * S, baseY + y * S, S, S);
  };

  const drawNormal = () => {
    const c = colors.normalFruit;
    pixel(1, 1, c);
    pixel(2, 1, c);
    pixel(1, 2, c);
    pixel(2, 2, c);
    pixel(2, 0, "#4b3b1d");
    pixel(2, 1, "#4b3b1d");
    pixel(1, 1, "rgba(255,255,255,0.5)");
  };

  const drawSpeedUp = () => {
    const c = colors.speedUp;
    pixel(1, 1, c);
    pixel(2, 1, c);
    pixel(2, 2, c);
    pixel(3, 2, c);
    pixel(2, 3, c);
    pixel(1, 3, c);
    pixel(1, 2, "rgba(255,255,255,0.5)");
  };

  const drawSlowDown = () => {
    const c = colors.slowDown;
    pixel(1, 1, c);
    pixel(2, 1, c);
    pixel(1, 2, c);
    pixel(2, 2, c);
    pixel(1, 3, c);
    pixel(2, 3, "rgba(255,255,255,0.4)");
    pixel(2, 0, "rgba(255,255,255,0.4)");
  };

  const drawQuickGrow = () => {
    const c = colors.quickGrow;
    pixel(2, 0, c);
    pixel(2, 1, c);
    pixel(1, 2, c);
    pixel(2, 2, c);
    pixel(3, 2, c);
    pixel(2, 3, c);
    pixel(2, 1, "rgba(255,255,255,0.45)");
  };

  const drawShrink = () => {
    const c = colors.shrink;
    pixel(1, 1, c);
    pixel(2, 1, c);
    pixel(1, 2, c);
    pixel(2, 2, c);
    pixel(3, 1, c);
    pixel(1, 3, c);
    pixel(3, 3, "rgba(255,255,255,0.4)");
  };

  const drawInvert = () => {
    const c = colors.invert;
    pixel(1, 1, c);
    pixel(2, 1, c);
    pixel(3, 1, c);
    pixel(1, 2, c);
    pixel(3, 2, c);
    pixel(2, 3, c);
    pixel(2, 1, "rgba(255,255,255,0.4)");
  };

  switch (fruit.type) {
    case FruitType.NORMAL:
      drawNormal();
      break;
    case FruitType.SPEED_UP:
      drawSpeedUp();
      break;
    case FruitType.SLOW_DOWN:
      drawSlowDown();
      break;
    case FruitType.QUICK_GROW:
      drawQuickGrow();
      break;
    case FruitType.SHRINK:
      drawShrink();
      break;
    case FruitType.INVERT:
      drawInvert();
      break;
    default:
      drawNormal();
  }
};

const draw = () => {
  drawGrid();
  drawFruit();
  drawSnake();

  if (gameOver) {
    const opacity = Math.min(1, (performance.now() - deathStart) / 900);
    ctx.fillStyle = `rgba(0,0,0,${0.5 * opacity})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = `rgba(255,255,255,${0.95 * opacity})`;
    ctx.font = "22px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("💧 你死了！", canvas.width / 2, canvas.height / 2 - 10);
    ctx.font = "16px system-ui";
    ctx.fillText("按 空格 继续游戏", canvas.width / 2, canvas.height / 2 + 16);
  }
};

const keyMap = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

const handleKey = (event) => {
  if (event.code === "Space") {
    if (gameOver) {
      reset();
      startBgm(true);
      return;
    }

    paused = !paused;
    if (paused) {
      stopBgm();
    } else {
      startBgm();
    }
    return;
  }

  const newDir = keyMap[event.code];
  if (!newDir || gameOver) return;

  // Prevent reversing direction
  if (newDir.x === -direction.x && newDir.y === -direction.y) return;
  nextDir = newDir;
  startBgm();
};

canvas.addEventListener("keydown", handleKey);
canvas.addEventListener("blur", () => {
  paused = true;
  stopBgm();
});

// Ensure canvas can receive focus for keyboard input
canvas.tabIndex = 0;
canvas.focus();

reset();
requestAnimationFrame(tick);
