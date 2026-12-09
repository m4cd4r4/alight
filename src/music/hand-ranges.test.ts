import assert from "node:assert/strict";
import test from "node:test";
import { Note } from "tonal";
import { isKeyCount, isSmallKeyboard, KEY_COUNTS, KEY_RANGES, LEFT_HAND, RIGHT_HAND, rangeCovering } from "./hand-ranges.ts";

test("each span has as many keys as its name says", () => {
  for (const count of KEY_COUNTS) {
    const { start, end } = KEY_RANGES[count];
    assert.equal(Note.midi(end)! - Note.midi(start)! + 1, Number(count), count);
  }
});

test("small keyboards are 25, 32 and 37 keys; each spans at least two octaves", () => {
  assert.deepEqual(KEY_COUNTS.filter(isSmallKeyboard), ["25", "32", "37"]);
  for (const count of KEY_COUNTS.filter(isSmallKeyboard)) {
    const { start, end } = KEY_RANGES[count];
    assert.ok(Note.midi(end)! - Note.midi(start)! >= 24, count);
  }
});

test("isKeyCount accepts only the listed sizes", () => {
  assert.equal(isKeyCount("25"), true);
  assert.equal(isKeyCount("88"), true);
  assert.equal(isKeyCount("24"), false);
  assert.equal(isKeyCount(null), false);
});

test("MIDI bounds match the note names", () => {
  assert.equal(Note.midi(LEFT_HAND.start), LEFT_HAND.loMidi);
  assert.equal(Note.midi(LEFT_HAND.end), LEFT_HAND.hiMidi);
  assert.equal(Note.midi(RIGHT_HAND.start), RIGHT_HAND.loMidi);
  assert.equal(Note.midi(RIGHT_HAND.end), RIGHT_HAND.hiMidi);
});

test("the two hand windows tile without overlap or gap", () => {
  assert.equal(RIGHT_HAND.loMidi, LEFT_HAND.hiMidi + 1);
});

test("every keyboard span of 49 keys and up covers both hand ranges", () => {
  for (const count of KEY_COUNTS.filter((k) => !isSmallKeyboard(k))) {
    const range = KEY_RANGES[count];
    const lo = Note.midi(range.start)!;
    const hi = Note.midi(range.end)!;
    assert.ok(lo <= LEFT_HAND.loMidi, `${count}: starts above the left hand`);
    assert.ok(hi >= RIGHT_HAND.hiMidi, `${count}: ends below the right hand`);
  }
});

test("rangeCovering keeps the window when every note fits", () => {
  assert.equal(rangeCovering(RIGHT_HAND, ["F3", "B4", "C4"]), RIGHT_HAND);
});

test("rangeCovering widens to the notes and ends on white keys", () => {
  const r = rangeCovering(RIGHT_HAND, ["G4", "C#6", "E3"]);
  assert.equal(r.start, "E3");
  assert.equal(r.end, "D6"); // C#6 is black, so the window runs to the next white key
  assert.equal(r.loMidi, Note.midi("E3"));
  assert.equal(r.hiMidi, Note.midi("D6"));
});
