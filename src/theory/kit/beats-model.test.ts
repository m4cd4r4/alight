import { test } from "node:test";
import assert from "node:assert/strict";
import { barBoundary, beatCentre, beatLeft, grid, pillBox, rowWidth } from "./beats-model.ts";

test("one cell of 56 per beat, a gap of 16 between bars", () => {
  const g = grid();
  assert.equal(beatLeft(0, g), 0);
  assert.equal(beatLeft(3, g), 168);
  assert.equal(beatLeft(4, g), 240);
  assert.equal(beatCentre(0, g), 28);
  assert.equal(beatCentre(4, g), 268);
});

test("row widths", () => {
  assert.equal(rowWidth(4, grid()), 224);
  assert.equal(rowWidth(8, grid()), 464);
  assert.equal(rowWidth(12, grid()), 704);
});

test("a pill is (beats x 56) - 8 wide and starts 4 into its cell", () => {
  const g = grid();
  assert.deepEqual(pillBox(0, 1, g), { x: 4, width: 48 });
  assert.deepEqual(pillBox(6, 2, g), { x: 356, width: 104 });
  assert.deepEqual(pillBox(0.5, 0.5, g), { x: 32, width: 20 });
});

test("the hairline sits in the middle of the gap", () => {
  assert.equal(barBoundary(0, grid()), 232);
  assert.equal(barBoundary(1, grid()), 472);
});

test("evenly spread beats over a fixed width", () => {
  const slow = grid(4, 120, 0);
  const fast = grid(8, 60, 0);
  assert.equal(rowWidth(4, slow), 480);
  assert.equal(rowWidth(8, fast), 480);
});
