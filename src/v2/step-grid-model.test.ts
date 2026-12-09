import { test } from "node:test";
import assert from "node:assert/strict";
import { isBarBoundary, makeCells, paint, toggle } from "./step-grid-model.ts";

test("makeCells builds an all-off row of the right length", () => {
  const c = makeCells(16);
  assert.equal(c.length, 16);
  assert.ok(c.every((v) => v === false));
});

test("paint sets one cell immutably and leaves the source untouched", () => {
  const c = makeCells(4);
  const next = paint(c, 2, true);
  assert.deepEqual(next, [false, false, true, false]);
  assert.deepEqual(c, [false, false, false, false]);
  assert.notEqual(next, c);
});

test("paint is a no-op copy when the cell already holds that value or is out of range", () => {
  const c = [false, true, false];
  assert.deepEqual(paint(c, 1, true), c);
  assert.deepEqual(paint(c, 9, true), c);
  assert.deepEqual(paint(c, -1, true), c);
});

test("toggle flips a cell and reports the landed state as the paint target", () => {
  const c = [false, true];
  const a = toggle(c, 0);
  assert.deepEqual(a.cells, [true, true]);
  assert.equal(a.target, true);
  const b = toggle(c, 1);
  assert.deepEqual(b.cells, [false, false]);
  assert.equal(b.target, false);
});

test("isBarBoundary marks every 4th column but never the first", () => {
  assert.equal(isBarBoundary(0), false);
  assert.equal(isBarBoundary(3), false);
  assert.equal(isBarBoundary(4), true);
  assert.equal(isBarBoundary(8), true);
  assert.equal(isBarBoundary(6, 3), true);
});
