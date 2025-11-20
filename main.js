// ====== CONFIG & FILESYSTEM ======

const AVAILABLE_COMMANDS = [
  "pwd",
  "ls",
  "cd",
  "mkdir",
  "touch",
  "cat",
  "echo",
  "help",
  "mario"
];

// Fake filesystem
let fs = {
  "/": {
    home: {},
    projects: {},
    "notes.txt": "This is a sample file."
  }
};

// Start at root (/)
let currentPath = ["/"];

// ====== PATH HELPERS ======

function getCurrentDir() {
  let node = fs["/"];
  for (let i = 1; i < currentPath.length; i++) {
    node = node[currentPath[i]];
  }
  return node;
}

function getPathString() {
  if (currentPath.length === 1) return "/";
  return "/" + currentPath.slice(1).join("/");
}

function changeDir(target) {
  if (target === "..") {
    if (currentPath.length > 1) currentPath.pop();
    return;
  }
  const dir = getCurrentDir();
  if (dir[target] && typeof dir[target] === "object") {
    currentPath.push(target);
  }
}

// ====== DOM ELEMENTS ======

const historyEl = document.getElementById("history");
const terminalWrapper = document.getElementById("terminal-wrapper");
const marioWrapper = document.getElementById("mario-wrapper");
const marioCanvas = document.getElementById("mario-canvas");
const inputTextEl = document.getElementById("input-text");

// ====== TERMINAL PRINT HELPERS ======

function printLine(text = "") {
  const line = document.createElement("div");
  line.textContent = text;
  historyEl.appendChild(line);
  historyEl.scrollTop = historyEl.scrollHeight;
}

function printError(text = "") {
  const line = document.createElement("div");
  line.innerHTML = `<span class="error">${text}</span>`;
  historyEl.appendChild(line);
  historyEl.scrollTop = historyEl.scrollHeight;
}

function printPromptAndCommand(cmd) {
  const line = document.createElement("div");
  line.innerHTML =
    `<span class="prompt">vibe@user:${getPathString()}$</span> ` + cmd;
  historyEl.appendChild(line);
  historyEl.scrollTop = historyEl.scrollHeight;
}

// ====== MARIO GAME STATE (3× SCALE) ======

// physics constants scaled ×3 to match larger world
const MARIO_GRAVITY = 4200;          // was 1400
const MARIO_MOVE_ACCEL = 3600;       // was 1200
const MARIO_FRICTION = 0.85;
const MARIO_JUMP_VELOCITY = -1560;   // was -520

let inMarioMode = false;
let marioCtx;

let marioWorld = {
  width: 6000,   // was 2000
  height: 1800,  // was 600
  cameraX: 0
};

let marioPlayer = {
  x: 300,        // was 100
  y: 0,
  width: 90,     // was 30
  height: 120,   // was 40
  vx: 0,
  vy: 0,
  onGround: false
};

let marioGroundY = 0; // set when Mario starts

// sizes for blocks and how high they sit above the ground (scaled ×3)
const BLOCK_SIZE = 120;                 // was 40
const BLOCK_HEIGHT_ABOVE_GROUND = 120;  // lowered so Mario can land on them

// x-positions for blocks; closer together so Mario can jump box-to-box
const marioBlocks = [
  { x: 1200 },
  { x: 1800 },
  { x: 2400 }
];

// coins in the world (spawned from question blocks)
let coins = [];
let coinCount = 0;

let marioKeys = { left: false, right: false, jump: false };
let marioLastTime = 0;
let marioRunning = false;

// ====== MARIO HELPERS ======

function resetMarioPlayer() {
  marioPlayer.x = 300;                                // match starting x
  marioPlayer.y = marioGroundY - marioPlayer.height;  // stand on ground
  marioPlayer.vx = 0;
  marioPlayer.vy = 0;
  marioPlayer.onGround = false;
  marioWorld.cameraX = 0;
}

function startMarioMode() {
  inMarioMode = true;
  marioRunning = true;

  // hide terminal, show mario
  terminalWrapper.classList.add("hidden");
  marioWrapper.classList.remove("hidden");

  // make canvas fill the window
  marioCanvas.width = window.innerWidth;
  marioCanvas.height = window.innerHeight;
  marioCtx = marioCanvas.getContext("2d");

  // ground near bottom of screen (scaled ×3: 120 → 360)
  marioGroundY = marioCanvas.height - 360;

  resetMarioPlayer();
  marioLastTime = performance.now();
  requestAnimationFrame(marioGameLoop);
}

function exitMarioMode() {
  marioRunning = false;
  inMarioMode = false;

  marioWrapper.classList.add("hidden");
  terminalWrapper.classList.remove("hidden");
}

// ====== MARIO LOOP & PHYSICS ======

function marioGameLoop(timestamp) {
  if (!marioRunning) return;

  const dt = (timestamp - marioLastTime) / 1000;
  marioLastTime = timestamp;

  updateMarioPhysics(dt);
  drawMarioWorld();

  requestAnimationFrame(marioGameLoop);
}

function updateMarioPhysics(dt) {
  // horizontal input
  if (marioKeys.left) marioPlayer.vx -= MARIO_MOVE_ACCEL * dt;
  if (marioKeys.right) marioPlayer.vx += MARIO_MOVE_ACCEL * dt;

  // friction
  marioPlayer.vx *= MARIO_FRICTION;

  // jump
  if (marioKeys.jump && marioPlayer.onGround) {
    marioPlayer.vy = MARIO_JUMP_VELOCITY;
    marioPlayer.onGround = false;
  }

  // gravity
  marioPlayer.vy += MARIO_GRAVITY * dt;

  // apply velocity
  marioPlayer.x += marioPlayer.vx * dt;
  marioPlayer.y += marioPlayer.vy * dt;

  // ==== BLOCK COLLISIONS (TOP + BOTTOM) WITH "STAND ON BLOCK" FIX ====
  const FEET_SNAP_EPSILON = 10; // how close feet can be to block top to "stick"

  marioPlayer.onGround = false; // we'll set true if grounded on block or ground

  for (let i = 0; i < marioBlocks.length; i++) {
    const b = marioBlocks[i];
    const blockTopY = marioGroundY - BLOCK_SIZE - BLOCK_HEIGHT_ABOVE_GROUND;
    const blockBottomY = blockTopY + BLOCK_SIZE;

    const prevBottom = (marioPlayer.y - marioPlayer.vy * dt) + marioPlayer.height;
    const prevTop = (marioPlayer.y - marioPlayer.vy * dt);

    const feet = marioPlayer.y + marioPlayer.height;

    const overlappingX =
      marioPlayer.x < b.x + BLOCK_SIZE &&
      marioPlayer.x + marioPlayer.width > b.x;

    // 1) Landing on top of a block (crossed from above)
    const fallingOntoBlock =
      prevBottom <= blockTopY &&
      feet >= blockTopY &&
      marioPlayer.vy > 0;

    // 2) Already standing on the block: feet are close to blockTopY and vy >= 0
    const stayingOnTop =
      overlappingX &&
      Math.abs(feet - blockTopY) <= FEET_SNAP_EPSILON &&
      marioPlayer.vy >= 0;

    if (overlappingX && (fallingOntoBlock || stayingOnTop)) {
      marioPlayer.y = blockTopY - marioPlayer.height;
      marioPlayer.vy = 0;
      marioPlayer.onGround = true;
      continue; // no need to check head-bump for this block this frame
    }

    // 3) Hitting the block from below (head bump)
    const nextTop = marioPlayer.y;
    const hittingFromBelow =
      overlappingX &&
      (prevTop >= blockBottomY && nextTop <= blockBottomY && marioPlayer.vy < 0);

    // Treat even-indexed blocks (0, 2, 4, ...) as question blocks
    const isQuestionBlock = i % 2 === 0;

    if (hittingFromBelow) {
      // stop upward movement
      marioPlayer.y = blockBottomY;
      marioPlayer.vy = 0;

      // if it's a question block, spawn a coin above it
      if (isQuestionBlock) {
        const coinX = b.x + BLOCK_SIZE / 2;
        const coinY = blockTopY - 30; // slightly above the block (scaled)
        coins.push({
          x: coinX,
          y: coinY,
          vy: -360,   // initial upward motion (scaled from -120)
          alive: true
        });
      }
    }
  }

  // ==== GROUND COLLISION (only if not on a block) ====
  if (!marioPlayer.onGround && marioPlayer.y + marioPlayer.height > marioGroundY) {
    marioPlayer.y = marioGroundY - marioPlayer.height;
    marioPlayer.vy = 0;
    marioPlayer.onGround = true;
  }

  // if player falls off the world, reset them (scaled: +200 → +600)
  if (marioPlayer.y > marioCanvas.height + 600) {
    resetMarioPlayer();
  }

  // update coins (float up, then fall, and check collection)
  const COIN_GRAVITY = 900;   // was 300
  const COIN_RADIUS = 30;     // was 10

  coins.forEach((coin) => {
    if (!coin.alive) return;

    // move coin
    coin.y += coin.vy * dt;
    coin.vy += COIN_GRAVITY * dt;

    // simple collision with Mario: check distance
    const marioCenterX = marioPlayer.x + marioPlayer.width / 2;
    const marioCenterY = marioPlayer.y + marioPlayer.height / 2;
    const dx = (coin.x - marioCenterX);
    const dy = (coin.y - marioCenterY);
    const distSq = dx * dx + dy * dy;
    const hitRadius = COIN_RADIUS + Math.max(marioPlayer.width, marioPlayer.height) / 3;

    if (distSq < hitRadius * hitRadius) {
      coin.alive = false;
      coinCount += 1;
    }

    // if the coin falls below ground, remove it (was 50 → 150)
    if (coin.y > marioGroundY + 150) {
      coin.alive = false;
    }
  });

  // keep only alive coins
  coins = coins.filter(c => c.alive);

  // camera follow
  marioWorld.cameraX = marioPlayer.x - marioCanvas.width / 3;
  if (marioWorld.cameraX < 0) marioWorld.cameraX = 0;
}

// ====== MARIO DRAW HELPERS (3× SCALE) ======

function drawMarioCharacter(ctx, x, y, width, height) {
  // Base measurements
  const bodyHeight = height * 0.55;
  const headHeight = height * 0.45;
  const bodyTop = y + headHeight;
  const centerX = x + width / 2;

  // Legs / lower overalls
  ctx.fillStyle = "#2646cc";
  ctx.fillRect(
    x + width * 0.1,
    bodyTop + bodyHeight * 0.45,
    width * 0.8,
    bodyHeight * 0.55
  );

  // Body
  ctx.fillRect(
    x + width * 0.15,
    bodyTop + bodyHeight * 0.1,
    width * 0.7,
    bodyHeight * 0.4
  );

  // Straps
  ctx.fillRect(x + width * 0.18, bodyTop, width * 0.12, bodyHeight * 0.5);
  ctx.fillRect(x + width * 0.7, bodyTop, width * 0.12, bodyHeight * 0.5);

  // Buttons
  ctx.fillStyle = "#ffd700";
  ctx.beginPath();
  ctx.arc(x + width * 0.24, bodyTop + bodyHeight * 0.35, width * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + width * 0.76, bodyTop + bodyHeight * 0.35, width * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const headRadius = Math.min(width, headHeight) * 0.45;
  const headCenterY = y + headHeight * 0.6;

  ctx.fillStyle = "#ffcc99";
  ctx.beginPath();
  ctx.arc(centerX, headCenterY, headRadius, 0, Math.PI * 2);
  ctx.fill();

  // Hat
  const hatHeight = headHeight * 0.55;
  ctx.fillStyle = "#ff0000";

  ctx.beginPath();
  ctx.ellipse(
    centerX,
    headCenterY - headRadius * 0.9,
    headRadius * 1.1,
    hatHeight * 0.6,
    0, 0, Math.PI * 2
  );
  ctx.fill();

  ctx.fillRect(
    centerX - headRadius * 1.2,
    headCenterY - headRadius * 0.3,
    headRadius * 2.4,
    headHeight * 0.18
  );

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(centerX, headCenterY - headRadius * 0.9, headRadius * 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = "#ffb380";
  ctx.beginPath();
  ctx.arc(
    centerX + headRadius * 0.3,
    headCenterY + headRadius * 0.05,
    headRadius * 0.35,
    0, Math.PI * 2
  );
  ctx.fill();

  // Mustache
  ctx.fillStyle = "#3b1f0f";
  ctx.beginPath();
  ctx.ellipse(
    centerX + headRadius * 0.1,
    headCenterY + headRadius * 0.35,
    headRadius * 0.6,
    headRadius * 0.25,
    0, 0, Math.PI
  );
  ctx.fill();

  // Eyes
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(centerX - headRadius * 0.2, headCenterY - headRadius * 0.1, headRadius * 0.12, 0, Math.PI * 2);
  ctx.arc(centerX + headRadius * 0.05, headCenterY - headRadius * 0.1, headRadius * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Hands (gloves)
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x + width * 0.05, bodyTop + bodyHeight * 0.4, width * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + width * 0.95, bodyTop + bodyHeight * 0.4, width * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Shoes
  ctx.fillStyle = "#5b2f17";
  ctx.fillRect(
    x + width * 0.1,
    bodyTop + bodyHeight * 0.95,
    width * 0.3,
    bodyHeight * 0.2
  );
  ctx.fillRect(
    x + width * 0.6,
    bodyTop + bodyHeight * 0.95,
    width * 0.3,
    bodyHeight * 0.2
  );
}

function drawBrickBlock(ctx, x, y, size) {
  ctx.fillStyle = "#b5651d";
  ctx.fillRect(x, y, size, size);

  ctx.strokeStyle = "#8b3e0f";
  ctx.lineWidth = 4; // thicker border for bigger block
  ctx.strokeRect(x, y, size, size);

  ctx.strokeStyle = "#8b3e0f";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + size / 2);
  ctx.lineTo(x + size, y + size / 2);
  ctx.moveTo(x + size / 2, y);
  ctx.lineTo(x + size / 2, y + size / 2);
  ctx.moveTo(x + size / 3, y + size / 2);
  ctx.lineTo(x + size / 3, y + size);
  ctx.moveTo(x + (2 * size) / 3, y + size / 2);
  ctx.lineTo(x + (2 * size) / 3, y + size);
  ctx.stroke();
}

function drawQuestionBlock(ctx, x, y, size) {
  ctx.fillStyle = "#f6b411";
  ctx.fillRect(x, y, size, size);

  ctx.strokeStyle = "#b57606";
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, size, size);

  ctx.fillStyle = "#ffffff";
  ctx.font = `${size * 0.7}px monospace`;
  ctx.fillText("?", x + size * 0.22, y + size * 0.75);
}

// hills & clouds scaled in size and positions
function drawHill(ctx, baseX, groundY, width, height) {
  ctx.fillStyle = "#2da14f";
  ctx.beginPath();
  ctx.moveTo(baseX, groundY);
  ctx.quadraticCurveTo(
    baseX + width / 2,
    groundY - height,
    baseX + width,
    groundY
  );
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, baseX, baseY, size) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(baseX, baseY, size * 0.6, 0, Math.PI * 2);
  ctx.arc(baseX + size * 0.6, baseY - size * 0.2, size * 0.5, 0, Math.PI * 2);
  ctx.arc(baseX + size * 1.3, baseY, size * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawMarioWorld() {
  const ctx = marioCtx;
  const camX = marioWorld.cameraX;

  ctx.clearRect(0, 0, marioCanvas.width, marioCanvas.height);

  // Sky
  ctx.fillStyle = "#5c94fc";
  ctx.fillRect(0, 0, marioCanvas.width, marioCanvas.height);

  // Hills (positions & sizes scaled ×3)
  const groundScreenY = marioGroundY;
  drawHill(ctx, 300 - camX * 0.5, groundScreenY, 600, 360);   // was 100,200,120
  drawHill(ctx, 1500 - camX * 0.5, groundScreenY, 780, 450);  // was 500,260,150
  drawHill(ctx, 2700 - camX * 0.5, groundScreenY, 660, 390);  // was 900,220,130

  // Clouds (positions & sizes scaled ×3)
  drawCloud(ctx, 600 - camX * 0.3, 360, 90);   // was 200,120,30
  drawCloud(ctx, 1800 - camX * 0.3, 240, 105); // was 600,80,35
  drawCloud(ctx, 3000 - camX * 0.3, 420, 90);  // was 1000,140,30

  // Ground
  ctx.fillStyle = "#2baf2b";
  ctx.fillRect(0, groundScreenY, marioCanvas.width, marioCanvas.height - groundScreenY);

  // Blocks (all same height above ground)
  const blockTopY = marioGroundY - BLOCK_SIZE - BLOCK_HEIGHT_ABOVE_GROUND;
  marioBlocks.forEach((b, index) => {
    const screenX = b.x - camX;

    if (index % 2 === 0) {
      drawQuestionBlock(ctx, screenX, blockTopY, BLOCK_SIZE);
    } else {
      drawBrickBlock(ctx, screenX, blockTopY, BLOCK_SIZE);
    }
  });

  // Coins (scaled radius & highlight)
  ctx.fillStyle = "#ffd700";
  coins.forEach((coin) => {
    const coinScreenX = coin.x - camX;
    ctx.beginPath();
    ctx.arc(coinScreenX, coin.y, 30, 0, Math.PI * 2); // radius 30
    ctx.fill();

    // simple shiny highlight
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(coinScreenX - 12, coin.y - 12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd700";
  });

  // Player
  const playerScreenX = marioPlayer.x - camX;
  drawMarioCharacter(ctx, playerScreenX, marioPlayer.y, marioPlayer.width, marioPlayer.height);

  // Coin counter (top-right, scaled font & padding)
  ctx.fillStyle = "#ffffff";
  ctx.font = "54px monospace"; // was 18px
  const label = `Coins: ${coinCount}`;
  const textWidth = ctx.measureText(label).width;
  ctx.fillText(label, marioCanvas.width - textWidth - 60, 90); // was -20,30

  // Instructions (scaled font & position)
  ctx.fillStyle = "#ffffff";
  ctx.font = "48px monospace"; // was 16px
  ctx.fillText("← / → move, Space jump, Esc exit", 60, 150); // was 20,30
}

// ====== COMMAND HANDLERS ======

function handlePwd() {
  printLine(getPathString());
}

function handleLs() {
  const dir = getCurrentDir();
  const names = Object.keys(dir);
  printLine(names.join("  "));
}

function handleCd(arg) {
  if (!arg) {
    printError("cd: missing argument");
    return;
  }
  const before = currentPath.slice();
  changeDir(arg);
  const after = currentPath.slice();
  if (before.toString() === after.toString() && arg !== "..") {
    printError("cd: no such file or directory: " + arg);
  }
}

function handleMkdir(arg) {
  if (!arg) {
    printError("mkdir: missing folder name");
    return;
  }
  const dir = getCurrentDir();
  if (dir[arg]) {
    printError("mkdir: cannot create directory '" + arg + "': File exists");
    return;
  }
  dir[arg] = {};
}

function handleTouch(arg) {
  if (!arg) {
    printError("touch: missing file name");
    return;
  }
  const dir = getCurrentDir();
  if (!dir[arg]) dir[arg] = "";
}

function handleCat(arg) {
  if (!arg) {
    printError("cat: missing file name");
    return;
  }
  const dir = getCurrentDir();
  const item = dir[arg];
  if (item === undefined || typeof item === "object") {
    printError("cat: " + arg + ": No such file");
    return;
  }
  printLine(item);
}

// Simple echo with optional file write: echo "hello" > file.txt
function handleEcho(fullLine) {
  // fullLine is everything after the word "echo"
  if (!fullLine) {
    printLine("");
    return;
  }

  const redirectIndex = fullLine.indexOf(">");
  // No redirect: just print text
  if (redirectIndex === -1) {
    let msg = fullLine.trim();
    if (msg.startsWith('"') && msg.endsWith('"') && msg.length >= 2) {
      msg = msg.slice(1, -1);
    }
    printLine(msg);
    return;
  }

  // With redirect: echo "hello" > file.txt
  const left = fullLine.slice(0, redirectIndex).trim();
  const right = fullLine.slice(redirectIndex + 1).trim();

  if (!right) {
    printError("echo: missing file name after '>'");
    return;
  }

  let msg = left;
  if (msg.startsWith('"') && msg.endsWith('"') && msg.length >= 2) {
    msg = msg.slice(1, -1);
  }

  const dir = getCurrentDir();
  dir[right] = msg; // overwrite / create file with this content
}

function handleHelp() {
  printLine("Available commands:");
  printLine("- pwd            : show the current folder (path)");
  printLine("- ls             : list folders and files in this folder");
  printLine("- cd <folder>    : move into a folder (or '..' to go up)");
  printLine("- mkdir <name>   : create a new folder in this folder");
  printLine("- touch <name>   : create a new empty file");
  printLine("- cat <file>     : show the contents of a file");
  printLine('- echo "txt" > f : write text into a file');
  printLine("- help           : show this list of commands");
  printLine("- mario          : start the Mario mini-game");
}

// ====== AUTOCOMPLETE ======

function autocompleteInput() {
  const text = inputBuffer;

  // autocomplete command
  if (!text.includes(" ")) {
    const prefix = text;
    const matches = AVAILABLE_COMMANDS.filter(cmd =>
      cmd.startsWith(prefix)
    );
    if (matches.length === 1) {
      inputBuffer = matches[0];
      inputTextEl.textContent = inputBuffer;
    }
    return;
  }

  // autocomplete argument (file/folder)
  const parts = text.split(" ");
  const argPrefix = parts[1] || "";
  const dir = getCurrentDir();
  const names = Object.keys(dir);
  const matches = names.filter(name => name.startsWith(argPrefix));

  if (matches.length === 1) {
    parts[1] = matches[0];
    inputBuffer = parts.join(" ");
    inputTextEl.textContent = inputBuffer;
  }
}

// ====== COMMAND HISTORY ======

let commandHistory = [];
let historyIndex = -1; // -1 = not browsing history

// ====== COMMAND ROUTER ======

function runCommand(input) {
  const trimmed = input.trim();
  if (!trimmed) return;

  // store in history
  commandHistory.push(trimmed);
  historyIndex = -1; // reset browsing whenever you run a command

  // basic split to get the command word
  const parts = trimmed.split(" ");
  const cmd = parts[0];
  const arg = parts[1];

  printPromptAndCommand(trimmed);

  switch (cmd) {
    case "pwd":
      handlePwd();
      break;
    case "ls":
      handleLs();
      break;
    case "cd":
      handleCd(arg);
      break;
    case "mkdir":
      handleMkdir(arg);
      break;
    case "touch":
      handleTouch(arg);
      break;
    case "cat":
      handleCat(arg);
      break;
    case "echo":
      // pass everything after the word "echo"
      handleEcho(trimmed.slice(4).trim());
      break;
    case "help":
      handleHelp();
      break;
    case "mario":
      startMarioMode();
      break;
    default:
      printError("command not found: " + cmd);
  }
}

// ====== INPUT HANDLING ======

let inputBuffer = "";

document.addEventListener("keydown", (e) => {
  // Mario controls
  if (inMarioMode) {
    if (e.key === "ArrowLeft") marioKeys.left = true;
    if (e.key === "ArrowRight") marioKeys.right = true;
    if (e.key === " ") marioKeys.jump = true;
    if (e.key === "Escape") exitMarioMode();
    e.preventDefault();
    return;
  }

  // ------- Terminal mode controls -------

  // Enter runs the command
  if (e.key === "Enter") {
    e.preventDefault();
    runCommand(inputBuffer);
    inputBuffer = "";
    inputTextEl.textContent = "";
    return;
  }

  // Tab: autocomplete
  if (e.key === "Tab") {
    e.preventDefault();
    autocompleteInput();
    return;
  }

  // Command history: ArrowUp / ArrowDown
  if (e.key === "ArrowUp") {
    e.preventDefault();
    if (commandHistory.length === 0) return;

    if (historyIndex === -1) {
      historyIndex = commandHistory.length - 1; // start from last command
    } else if (historyIndex > 0) {
      historyIndex -= 1;
    }

    inputBuffer = commandHistory[historyIndex];
    inputTextEl.textContent = inputBuffer;
    return;
  }

  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (commandHistory.length === 0) return;

    if (historyIndex === -1) {
      // nothing to do, stay empty
      return;
    } else if (historyIndex < commandHistory.length - 1) {
      historyIndex += 1;
      inputBuffer = commandHistory[historyIndex];
    } else {
      // go past the last history entry -> clear input
      historyIndex = -1;
      inputBuffer = "";
    }

    inputTextEl.textContent = inputBuffer;
    return;
  }

  // Backspace deletes last character
  if (e.key === "Backspace") {
    e.preventDefault();
    inputBuffer = inputBuffer.slice(0, -1);
    inputTextEl.textContent = inputBuffer;
    return;
  }

  // Normal characters: add to buffer
  if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
    inputBuffer += e.key;
    inputTextEl.textContent = inputBuffer;
  }
});

document.addEventListener("keyup", (e) => {
  if (!inMarioMode) return;
  if (e.key === "ArrowLeft") marioKeys.left = false;
  if (e.key === "ArrowRight") marioKeys.right = false;
  if (e.key === " ") marioKeys.jump = false;
});
