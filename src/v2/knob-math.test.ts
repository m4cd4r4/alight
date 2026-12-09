import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arcAngle,
  clampValue,
  describeArc,
  fractionOf,
  polarPoint,
  quantize,
  valueFromDrag,
  KNOB_START,
  KNOB_SWEEP,
  type KnobRange,
} from "./knob-math.ts";

const bpm: KnobRange = { min: 40, max: 220, step: 1 };
const gain: KnobRange = { min: 0, max: 1, step: 0.01 };

test("clampValue holds inside the range", () => {
  assert.equal(clampValue(10, bpm), 40);
  assert.equal(clampValue(999, bpm), 220);
  assert.equal(clampValue(100, bpm), 100);
});

test("quantize snaps to the step and stays clean on fractional steps", () => {
  assert.equal(quantize(100.4, bpm), 100);
  assert.equal(quantize(100.6, bpm), 101);
  // no float drift on a 0.01 step
  assert.equal(quantize(0.3, gain), 0.3);
  assert.equal(quantize(0.334, gain), 0.33);
});

test("quantize clamps out-of-range results", () => {
  assert.equal(quantize(500, bpm), 220);
  assert.equal(quantize(-5, gain), 0);
});

test("fractionOf maps min->0, max->1, midpoint->0.5, and clamps", () => {
  assert.equal(fractionOf(40, bpm), 0);
  assert.equal(fractionOf(220, bpm), 1);
  assert.equal(fractionOf(130, bpm), 0.5);
  assert.equal(fractionOf(0, bpm), 0);
  assert.equal(fractionOf(999, bpm), 1);
});

test("valueFromDrag: up (negative dy) increases, down decreases", () => {
  // 200px sweeps the whole 180-wide range once
  assert.equal(valueFromDrag(130, -100, bpm, 200), 220);
  assert.equal(valueFromDrag(130, 100, bpm, 200), 40);
  assert.equal(valueFromDrag(130, 0, bpm, 200), 130);
});

test("arcAngle spans the 270-degree sweep from -135 to +135", () => {
  assert.equal(arcAngle(0), KNOB_START);
  assert.equal(arcAngle(1), KNOB_START + KNOB_SWEEP);
  assert.equal(arcAngle(0.5), 0);
});

test("polarPoint puts 0deg at 12 o'clock (straight up)", () => {
  const p = polarPoint(50, 50, 10, 0);
  assert.ok(Math.abs(p.x - 50) < 1e-9);
  assert.ok(Math.abs(p.y - 40) < 1e-9);
});

test("describeArc emits a valid two-point arc path", () => {
  const d = describeArc(36, 36, 28, KNOB_START, KNOB_START + KNOB_SWEEP);
  assert.match(d, /^M [\d.-]+ [\d.-]+ A 28 28 0 [01] 0 [\d.-]+ [\d.-]+$/);
  // sweep > 180 sets the large-arc flag
  assert.match(d, / A 28 28 0 1 0 /);
});
