import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_HELD, handOf, press, release, releaseAll, replaceAll, splitHands, type HeldState } from "./held.ts";

const down = (notes: string[], source: "midi" | "pointer" | "keys" | "mic" = "midi", from: HeldState = EMPTY_HELD) =>
  notes.reduce((s, n) => press(s, n, source), from);

test("nothing held to begin with: nothing shown, not dimmed", () => {
  assert.deepEqual(EMPTY_HELD.held, []);
  assert.deepEqual(EMPTY_HELD.shown, []);
  assert.equal(EMPTY_HELD.dimmed, false);
});

test("pressed notes are held and shown, lowest first, whatever the press order", () => {
  const s = down(["G4", "C4", "E4"]);
  assert.deepEqual(s.held, ["C4", "E4", "G4"]);
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
  assert.equal(s.dimmed, false);
});

test("lifting fingers one at a time keeps the whole chord shown, and dims it only when all are up", () => {
  let s = down(["C4", "E4", "G4"]);
  s = release(s, "C4", "midi");
  assert.deepEqual(s.held, ["E4", "G4"]);
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
  assert.equal(s.dimmed, false);
  s = release(s, "E4", "midi");
  assert.equal(s.dimmed, false);
  s = release(s, "G4", "midi");
  assert.deepEqual(s.held, []);
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
  assert.equal(s.dimmed, true);
});

test("the next press after all keys were up clears the old chord and starts again", () => {
  let s = down(["C4", "E4", "G4"]);
  for (const n of ["C4", "E4", "G4"]) s = release(s, n, "midi");
  s = press(s, "A3", "midi");
  assert.deepEqual(s.shown, ["A3"]);
  assert.deepEqual(s.held, ["A3"]);
  assert.equal(s.dimmed, false);
});

test("swapping one finger while the others stay down shows the new chord", () => {
  let s = down(["C4", "E4", "G4"]);
  s = release(s, "E4", "midi");
  s = press(s, "F4", "midi");
  assert.deepEqual(s.shown, ["C4", "F4", "G4"]);
});

test("a smaller set held after the peak does not shrink what is shown", () => {
  let s = down(["C4", "E4", "G4"]);
  s = release(s, "E4", "midi");
  s = release(s, "G4", "midi");
  s = press(s, "D4", "midi");
  assert.deepEqual(s.held, ["C4", "D4"]);
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
});

test("a release for a note that was never pressed changes nothing", () => {
  const s = down(["C4"]);
  assert.equal(release(s, "D4", "midi"), s);
  assert.equal(release(s, "C4", "pointer"), s);
  assert.equal(release(EMPTY_HELD, "C4", "midi"), EMPTY_HELD);
});

test("pressing a held note again returns the same state", () => {
  const s = down(["C4"]);
  assert.equal(press(s, "C4", "midi"), s);
});

test("a note stays held until every source that pressed it lets go", () => {
  let s = press(EMPTY_HELD, "C4", "midi");
  s = press(s, "C4", "pointer");
  s = release(s, "C4", "pointer");
  assert.deepEqual(s.held, ["C4"]);
  s = release(s, "C4", "midi");
  assert.deepEqual(s.held, []);
  assert.equal(s.dimmed, true);
});

test("different sources build one chord", () => {
  let s = press(EMPTY_HELD, "C4", "keys");
  s = press(s, "E4", "pointer");
  s = press(s, "G4", "midi");
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
});

test("replaceAll sets a source's whole set at once and collapses repeats", () => {
  let s = replaceAll(EMPTY_HELD, ["G4", "C4", "C4", "E4"], "mic");
  assert.deepEqual(s.held, ["C4", "E4", "G4"]);
  const same = replaceAll(s, ["C4", "E4", "G4"], "mic");
  assert.equal(same, s, "an unchanged set is the same state, so React skips the render");
  s = replaceAll(s, [], "mic");
  assert.deepEqual(s.held, []);
  assert.deepEqual(s.shown, ["C4", "E4", "G4"]);
  assert.equal(s.dimmed, true);
});

test("replaceAll with nothing on an empty state is not a dimmed chord", () => {
  assert.equal(replaceAll(EMPTY_HELD, [], "mic"), EMPTY_HELD);
});

test("releaseAll lets go of one source only", () => {
  let s = press(EMPTY_HELD, "C4", "midi");
  s = press(s, "E4", "keys");
  s = releaseAll(s, "keys");
  assert.deepEqual(s.held, ["C4"]);
});

test("hand colour uses the Play split: E3 and below left, F3 and up right", () => {
  assert.equal(handOf("C2"), "left");
  assert.equal(handOf("E3"), "left");
  assert.equal(handOf("F3"), "right");
  assert.equal(handOf("C4"), "right");
  assert.equal(handOf("C7"), "right");
  assert.equal(handOf("A0"), "left");
});

test("splitHands puts A3-C4-E4-G4 as one left and three right", () => {
  const { left, right } = splitHands(["A3", "C4", "E4", "G4"]);
  assert.deepEqual(left.map((n) => n.note), []);
  assert.deepEqual(right.map((n) => n.note), ["A3", "C4", "E4", "G4"]);
  const low = splitHands(["A2", "C4", "E4", "G4"]);
  assert.deepEqual(low.left.map((n) => n.note), ["A2"]);
  assert.equal(low.right.length, 3);
});
