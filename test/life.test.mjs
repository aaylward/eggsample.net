import assert from "node:assert/strict";
import { test } from "node:test";
import { addStartingShapes, createWorld, getCell, resize, scramble, setCell, step } from "../life.js";

function worldWith(rows, cols, alive) {
  const world = createWorld(rows, cols);
  for (const [row, col] of alive) setCell(world, row, col, true);
  return world;
}

function living(world) {
  const alive = [];
  for (let row = 0; row < world.rows; row++) {
    for (let col = 0; col < world.cols; col++) {
      if (getCell(world, row, col)) alive.push([row, col]);
    }
  }
  return alive;
}

function run(world, generations) {
  for (let i = 0; i < generations; i++) world = step(world);
  return world;
}

test("a lone cell dies", () => {
  assert.deepEqual(living(step(worldWith(5, 5, [[2, 2]]))), []);
});

test("a crowded cell dies", () => {
  const world = worldWith(5, 5, [[1, 2], [2, 1], [2, 2], [2, 3], [3, 2]]);
  assert.equal(getCell(step(world), 2, 2), false);
});

test("a block stays put", () => {
  const block = [[1, 1], [1, 2], [2, 1], [2, 2]];
  assert.deepEqual(living(step(worldWith(5, 5, block))), block);
});

test("a blinker flips", () => {
  const world = worldWith(5, 5, [[1, 2], [2, 2], [3, 2]]);
  assert.deepEqual(living(step(world)), [[2, 1], [2, 2], [2, 3]]);
});

test("a glider wraps around the edges back to where it started", () => {
  const world = worldWith(8, 8, [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]]);
  assert.notDeepEqual(living(run(world, 4)), living(world));
  assert.deepEqual(living(run(world, 32)), living(world));
});

test("resizing keeps cells centered and drops what no longer fits", () => {
  const world = worldWith(5, 5, [[0, 0], [2, 2]]);
  assert.deepEqual(living(resize(world, 9, 7)), [[2, 1], [4, 3]]);
  assert.deepEqual(living(resize(world, 3, 3)), [[1, 1]]);
});

test("the starting pulsar repeats every three generations", () => {
  const world = createWorld(100, 30);
  addStartingShapes(world);
  const middle = (w) => living(w).filter(([row]) => row > 40 && row < 60);
  assert.equal(middle(world).length, 48);
  assert.deepEqual(middle(run(world, 3)), middle(world));
});

test("scramble respects the density and leaves the original alone", () => {
  const world = createWorld(4, 6);
  assert.equal(living(scramble(world, 1)).length, 24);
  assert.equal(living(scramble(world, 0)).length, 0);
  assert.equal(living(world).length, 0);
});
