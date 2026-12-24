// Game of Life on a grid whose edges wrap around.

export function createWorld(rows, cols) {
  return { rows, cols, cells: new Uint8Array(rows * cols) };
}

function index(world, row, col) {
  const { rows, cols } = world;
  return ((row % rows + rows) % rows) * cols + (col % cols + cols) % cols;
}

export function getCell(world, row, col) {
  return world.cells[index(world, row, col)] === 1;
}

export function setCell(world, row, col, alive) {
  world.cells[index(world, row, col)] = alive ? 1 : 0;
}

export function step(world) {
  const { rows, cols, cells } = world;
  const next = createWorld(rows, cols);
  for (let row = 0; row < rows; row++) {
    const above = ((row + rows - 1) % rows) * cols;
    const here = row * cols;
    const below = ((row + 1) % rows) * cols;
    for (let col = 0; col < cols; col++) {
      const left = (col + cols - 1) % cols;
      const right = (col + 1) % cols;
      const neighbors =
        cells[above + left] + cells[above + col] + cells[above + right] +
        cells[here + left] + cells[here + right] +
        cells[below + left] + cells[below + col] + cells[below + right];
      next.cells[here + col] = neighbors === 3 || (neighbors === 2 && cells[here + col]) ? 1 : 0;
    }
  }
  return next;
}

// Copies the world into a new size, keeping it centered. Cells that no longer fit are dropped.
export function resize(world, rows, cols) {
  const next = createWorld(rows, cols);
  const rowShift = Math.floor((rows - world.rows) / 2);
  const colShift = Math.floor((cols - world.cols) / 2);
  for (let row = 0; row < world.rows; row++) {
    for (let col = 0; col < world.cols; col++) {
      const r = row + rowShift;
      const c = col + colShift;
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        next.cells[r * cols + c] = world.cells[row * world.cols + col];
      }
    }
  }
  return next;
}

export function scramble(world, density = 0.25) {
  const next = createWorld(world.rows, world.cols);
  for (let i = 0; i < next.cells.length; i++) {
    next.cells[i] = Math.random() < density ? 1 : 0;
  }
  return next;
}

const GLIDER = [
  ".O.",
  "..O",
  "OOO",
];

const PROBE = [
  ".O.....O....",
  ".O.OOO.O.OOO",
  ".O.....O....",
];

const PULSAR = [
  "..OOO...OOO..",
  ".............",
  "O....O.O....O",
  "O....O.O....O",
  "O....O.O....O",
  "..OOO...OOO..",
  ".............",
  "..OOO...OOO..",
  "O....O.O....O",
  "O....O.O....O",
  "O....O.O....O",
  ".............",
  "..OOO...OOO..",
];

function stamp(world, pattern, centerRow, centerCol) {
  const top = Math.round(centerRow - pattern.length / 2);
  const left = Math.round(centerCol - pattern[0].length / 2);
  pattern.forEach((line, row) => {
    [...line].forEach((char, col) => {
      if (char === "O") setCell(world, top + row, left + col, true);
    });
  });
}

// Spreads as many copies as fit across a row, `spacing` columns apart or more.
function stampRow(world, pattern, row, spacing) {
  const count = Math.max(1, Math.floor(world.cols / spacing));
  for (let i = 0; i < count; i++) {
    stamp(world, pattern, row, (world.cols * (i + 0.5)) / count);
  }
}

export function addStartingShapes(world) {
  stampRow(world, PROBE, world.rows * 0.15, 26);
  stampRow(world, PULSAR, world.rows * 0.5, 36);
  stampRow(world, GLIDER, world.rows * 0.85, 12);
}
