import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clock,
  fillFraction,
  FILL_CAP,
  stageIndex,
  TRANSFORM_STAGES,
} from "./theatre.ts";

test("clock formats elapsed ms as m:ss with zero-padded seconds", () => {
  assert.equal(clock(0), "0:00");
  assert.equal(clock(47_000), "0:47");
  assert.equal(clock(125_000), "2:05");
  assert.equal(clock(-500), "0:00"); // never negative
});

test("fillFraction is 0 at the start and never reaches the cap from elapsed alone", () => {
  assert.equal(fillFraction(0), 0);
  assert.ok(fillFraction(90_000) > 0 && fillFraction(90_000) < FILL_CAP);
  // Even far past any realistic analysis it stays capped - only a real resolve snaps to 1.
  assert.ok(fillFraction(10 * 60_000) <= FILL_CAP);
});

test("fillFraction is monotonic in elapsed time", () => {
  let prev = -1;
  for (let t = 0; t <= 200_000; t += 5_000) {
    const f = fillFraction(t);
    assert.ok(f >= prev, `expected ${f} >= ${prev} at ${t}ms`);
    prev = f;
  }
});

test("stageIndex advances through the four stages in order", () => {
  assert.equal(stageIndex(0), 0);
  assert.equal(stageIndex(5_000), 0);
  assert.equal(stageIndex(10_000), 1);
  assert.equal(stageIndex(30_000), 2);
  assert.equal(stageIndex(60_000), 3);
  assert.equal(stageIndex(10 * 60_000), TRANSFORM_STAGES.length - 1); // clamps at the last
});
