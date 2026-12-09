import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LOWER_BOTTOM,
  LOWER_LINES,
  LOWER_TOP,
  UPPER_LINES,
  gapFor,
  ledgersG,
  lineG,
  noteG,
} from "./staff-model.ts";

test("the upper staff's lines hold E4 G4 B4 D5 F5", () => {
  UPPER_LINES.forEach((n, i) => assert.equal(noteG(n, "treble"), lineG("treble", i), n));
});

test("the lower staff's lines hold G2 B2 D3 F3 A3", () => {
  LOWER_LINES.forEach((n, i) => assert.equal(noteG(n, "bass"), lineG("bass", i), n));
});

test("the staffs are 5g apart", () => {
  assert.equal(LOWER_TOP - 4, 5);
  assert.equal(LOWER_BOTTOM, 13);
});

test("one step is half a gap", () => {
  assert.equal(noteG("G4", "treble"), 3);
  assert.equal(noteG("A4", "treble"), 2.5);
  assert.equal(noteG("F4", "treble"), 3.5);
});

test("Middle C hangs on a ledger under the top staff and over the bottom staff", () => {
  assert.equal(noteG("C4", "treble"), 5);
  assert.deepEqual(ledgersG("C4", "treble"), [5]);
  assert.equal(noteG("C4", "bass"), 8);
  assert.deepEqual(ledgersG("C4", "bass"), [8]);
  assert.deepEqual(ledgersG("D4", "treble"), []);
});

test("notes inside a staff need no ledger", () => {
  assert.deepEqual(ledgersG("G4", "treble"), []);
  assert.deepEqual(ledgersG("F3", "bass"), []);
});

test("a gap is 16, or 12 on a narrow column", () => {
  assert.equal(gapFor(false), 16);
  assert.equal(gapFor(true), 12);
});
