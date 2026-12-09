import assert from "node:assert/strict";
import { test } from "node:test";
import { FADE_AFTER, lightBack, missBringsLight, NO_COUNTS, playedRight, showNext, targetLight } from "./fade.ts";

test("a note's light dims after it has been played right twice", () => {
  assert.equal(FADE_AFTER, 2);
  let c = NO_COUNTS;
  assert.equal(targetLight("fade", c, "E4", false), "lit");
  c = playedRight(c, "E4");
  assert.equal(targetLight("fade", c, "E4", false), "lit");
  c = playedRight(c, "E4");
  assert.equal(targetLight("fade", c, "E4", false), "dim");
  // Other notes keep their own count.
  assert.equal(targetLight("fade", c, "D4", false), "lit");
});

test("a miss or a pause brings the light back, and the note needs two more right plays to dim again", () => {
  let c = playedRight(playedRight(NO_COUNTS, "C4"), "C4");
  assert.equal(targetLight("fade", c, "C4", false), "dim");
  assert.equal(targetLight("fade", c, "C4", true), "lit");
  c = lightBack(c, "C4");
  assert.equal(targetLight("fade", c, "C4", false), "lit");
  c = playedRight(c, "C4");
  assert.equal(targetLight("fade", c, "C4", false), "lit");
  c = playedRight(c, "C4");
  assert.equal(targetLight("fade", c, "C4", false), "dim");
});

test("the unlit replay shows no light until a pause calls it back; a miss alone does not", () => {
  assert.equal(targetLight("unlit", NO_COUNTS, "G4", false), "off");
  assert.equal(targetLight("unlit", NO_COUNTS, "G4", true), "lit");
  assert.equal(missBringsLight("unlit"), false);
  assert.equal(missBringsLight("fade"), true);
});

test("the next-note preview never gives away a faded note", () => {
  const c = playedRight(playedRight(NO_COUNTS, "D4"), "D4");
  assert.equal(showNext("fade", c, "lit", "E4"), true);
  assert.equal(showNext("fade", c, "lit", "D4"), false); // next note is faded
  assert.equal(showNext("fade", c, "dim", "E4"), false); // the target itself is dim
  assert.equal(showNext("unlit", NO_COUNTS, "lit", "E4"), false);
});

test("counts are never mutated in place", () => {
  const before = playedRight(NO_COUNTS, "C4");
  playedRight(before, "C4");
  lightBack(before, "C4");
  assert.deepEqual(before, { C4: 1 });
  assert.deepEqual(NO_COUNTS, {});
});
