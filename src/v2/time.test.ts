import { test } from "node:test";
import assert from "node:assert/strict";
import { formatClock } from "./time.ts";

test("formatClock renders m:ss and pads seconds", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(7), "0:07");
  assert.equal(formatClock(63), "1:03");
  assert.equal(formatClock(600), "10:00");
});

test("formatClock floors fractional seconds", () => {
  assert.equal(formatClock(7.9), "0:07");
});

test("formatClock guards NaN and negatives", () => {
  assert.equal(formatClock(NaN), "0:00");
  assert.equal(formatClock(-5), "0:00");
  assert.equal(formatClock(Infinity), "0:00");
});
