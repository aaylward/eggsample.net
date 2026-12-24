import {
  addStartingShapes, createWorld, getCell, resize, scramble, setCell, step,
} from "./life.js";

const TARGET_CELL_SIZE = 16;

const canvas = document.querySelector("#world");
const context = canvas.getContext("2d");
const playButton = document.querySelector("#play");
const speedInput = document.querySelector("#speed");
const status = document.querySelector("#status");

const styles = getComputedStyle(document.documentElement);
const colors = {
  white: styles.getPropertyValue("--white"),
  yolk: styles.getPropertyValue("--yolk"),
  ink: styles.getPropertyValue("--ink"),
  grid: "rgba(23, 56, 63, 0.09)",
};

let world = null;
let cellSize = TARGET_CELL_SIZE;
let timer = null;
let stroke = null;
let cursor = null;
let drawQueued = false;

function requestDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    draw();
  });
}

function fillCircles(radius, color) {
  context.beginPath();
  for (let row = 0; row < world.rows; row++) {
    for (let col = 0; col < world.cols; col++) {
      if (!getCell(world, row, col)) continue;
      const x = (col + 0.5) * cellSize;
      const y = (row + 0.5) * cellSize;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  context.fillStyle = color;
  context.fill();
}

function draw() {
  const width = world.cols * cellSize;
  const height = world.rows * cellSize;
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.beginPath();
  for (let col = 0; col <= world.cols; col++) {
    context.moveTo(col * cellSize, 0);
    context.lineTo(col * cellSize, height);
  }
  for (let row = 0; row <= world.rows; row++) {
    context.moveTo(0, row * cellSize);
    context.lineTo(width, row * cellSize);
  }
  context.strokeStyle = colors.grid;
  context.lineWidth = 1;
  context.stroke();

  // Whites are wider than a cell so that neighbors run together.
  fillCircles(cellSize * 0.64, colors.white);
  fillCircles(cellSize * 0.3, colors.yolk);

  if (cursor) {
    context.strokeStyle = colors.ink;
    context.lineWidth = 3;
    context.strokeRect(cursor.col * cellSize, cursor.row * cellSize, cellSize, cellSize);
  }
}

function fitToScreen() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;

  const cols = Math.max(3, Math.round(width / TARGET_CELL_SIZE));
  cellSize = width / cols;
  const rows = Math.max(3, Math.floor(height / cellSize));

  if (!world) {
    world = createWorld(rows, cols);
    addStartingShapes(world);
  } else if (rows !== world.rows || cols !== world.cols) {
    world = resize(world, rows, cols);
    stroke = null;
    if (cursor) moveCursor(0, 0);
  }

  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function tick() {
  world = step(world);
  requestDraw();
  timer = setTimeout(tick, 500 / speedInput.valueAsNumber);
}

function togglePlaying() {
  if (timer === null) {
    tick();
  } else {
    clearTimeout(timer);
    timer = null;
  }
  playButton.textContent = timer === null ? "Start" : "Pause";
}

function cellAt(event) {
  const row = Math.floor(event.offsetY / cellSize);
  const col = Math.floor(event.offsetX / cellSize);
  return {
    row: Math.min(Math.max(row, 0), world.rows - 1),
    col: Math.min(Math.max(col, 0), world.cols - 1),
  };
}

// Pointer events can skip cells during a fast drag, so fill in the line between them.
function paintLine(from, to, alive) {
  const steps = Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col), 1);
  for (let i = 0; i <= steps; i++) {
    const row = Math.round(from.row + ((to.row - from.row) * i) / steps);
    const col = Math.round(from.col + ((to.col - from.col) * i) / steps);
    setCell(world, row, col, alive);
  }
  requestDraw();
}

function moveCursor(rowDelta, colDelta) {
  const from = cursor ?? { row: world.rows >> 1, col: world.cols >> 1 };
  cursor = {
    row: Math.min(Math.max(from.row + rowDelta, 0), world.rows - 1),
    col: Math.min(Math.max(from.col + colDelta, 0), world.cols - 1),
  };
  requestDraw();
}

function announceCursor() {
  const state = getCell(world, cursor.row, cursor.col) ? "egg" : "empty";
  status.textContent = `Row ${cursor.row + 1}, column ${cursor.col + 1}, ${state}`;
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  cursor = null;
  const cell = cellAt(event);
  stroke = { last: cell, alive: !getCell(world, cell.row, cell.col) };
  paintLine(cell, cell, stroke.alive);
});

canvas.addEventListener("pointermove", (event) => {
  if (!stroke || !event.isPrimary) return;
  const cell = cellAt(event);
  if (cell.row === stroke.last.row && cell.col === stroke.last.col) return;
  paintLine(stroke.last, cell, stroke.alive);
  stroke.last = cell;
});

canvas.addEventListener("lostpointercapture", () => {
  stroke = null;
});

const ARROWS = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

canvas.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key in ARROWS) {
    moveCursor(...ARROWS[event.key]);
  } else if (event.key === "Enter" || event.key === " ") {
    if (!cursor) moveCursor(0, 0);
    setCell(world, cursor.row, cursor.col, !getCell(world, cursor.row, cursor.col));
    requestDraw();
  } else {
    return;
  }
  event.preventDefault();
  announceCursor();
});

canvas.addEventListener("focus", () => {
  if (canvas.matches(":focus-visible")) moveCursor(0, 0);
});

canvas.addEventListener("blur", () => {
  cursor = null;
  requestDraw();
});

playButton.addEventListener("click", togglePlaying);

document.querySelector("#scramble").addEventListener("click", () => {
  world = scramble(world);
  requestDraw();
});

document.querySelector("#clear").addEventListener("click", () => {
  world = createWorld(world.rows, world.cols);
  requestDraw();
});

new ResizeObserver(fitToScreen).observe(canvas);
