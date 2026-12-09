import assert from "node:assert/strict";
import test from "node:test";
import { foldInto, foldVoiced, matchPlayed } from "./fold.ts";
import { scoreChord } from "./score.ts";

test("matchPlayed: a played note takes the target of the same name, any octave", () => {
  // MPK Mini at its default octave: C3 played for a left-hand C2.
  const out = matchPlayed(new Set(["C3"]), ["C2", "E2", "G2"]);
  assert.deepEqual([...out], ["C2"]);
});

test("matchPlayed: exact hits stay, wrong notes pass through as extra", () => {
  const out = matchPlayed(new Set(["C4", "D4"]), ["C4", "E4"]);
  assert.deepEqual([...out].sort(), ["C4", "D4"]);
});

test("matchPlayed: sharps match whatever the octave", () => {
  assert.deepEqual([...matchPlayed(new Set(["F#4"]), ["F#2"])], ["F#2"]);
});

test("matchPlayed: two notes of one name fill two targets of that name", () => {
  // Left-hand octave C2 + C3 on a keyboard that starts at C3: C3 is exact, C4 takes C2.
  assert.deepEqual([...matchPlayed(new Set(["C4", "C3"]), ["C2", "C3"])].sort(), ["C2", "C3"]);
});

test("matchPlayed: no targets or no notes returns the input", () => {
  const held = new Set(["C4"]);
  assert.equal(matchPlayed(held, []), held);
  const none = new Set<string>();
  assert.equal(matchPlayed(none, ["C4"]), none);
});

test("a whole left-hand chord played an octave up scores complete", () => {
  const target = new Set(["C2", "E2", "G2"]);
  const played = matchPlayed(new Set(["C3", "E3", "G3"]), [...target]);
  const s = scoreChord(target, played);
  assert.equal(s.complete, true);
  assert.equal(s.extra.length, 0);
});

test("foldInto moves a note by octaves into the span", () => {
  assert.equal(foldInto("C2", "C3", "C5"), "C3");
  assert.equal(foldInto("E2", "C3", "C5"), "E3");
  assert.equal(foldInto("D6", "C3", "C5"), "D4");
  assert.equal(foldInto("G4", "C3", "C5"), "G4");
  assert.equal(foldInto("A#1", "C3", "C5"), "A#3");
});

test("foldInto onto a lesson's keys: a small keyboard's octave still scores", () => {
  // Most lessons show C4 to C5; the left-hand lesson shows C3 to G3.
  assert.equal(foldInto("C3", "C4", "C5"), "C4");
  assert.equal(foldInto("E3", "C4", "C5"), "E4");
  assert.equal(foldInto("C6", "C4", "C5"), "C5");
  assert.equal(foldInto("C5", "C4", "C5"), "C5");
  assert.equal(foldInto("G2", "C3", "G3"), "G3");
  assert.equal(foldInto("C4", "C3", "G3"), "C3");
});

test("foldVoiced keeps fingers and leaves in-range notes untouched", () => {
  const notes = [{ note: "C2", finger: 5 }, { note: "G3", finger: 1 }];
  const out = foldVoiced(notes, "C3", "C5");
  assert.deepEqual(out, [{ note: "C3", finger: 5 }, { note: "G3", finger: 1 }]);
  assert.equal(out[1], notes[1]);
});
