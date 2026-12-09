import assert from "node:assert/strict";
import { test } from "node:test";
import { opening, scoreSong, summarise, triad } from "./score.mjs";

test("triad keeps root and major/minor, drops extensions and inversions", () => {
  assert.deepEqual(triad("F#m7/C#"), { pc: 6, minor: true });
  assert.deepEqual(triad("Cmaj7"), { pc: 0, minor: false });
  assert.deepEqual(triad("Bb"), { pc: 10, minor: false });
  assert.equal(triad("N"), null);
});

test("opening collapses repeats and skips non-chords", () => {
  assert.equal(opening(["N", "C", "C", "G", "Am", "F", "C"], 4).length, 4);
  assert.deepEqual(opening(["C", "C", "C", "G"], 4).map((t) => t.pc), [0, 7]);
});

test("exact match ignores extensions and enharmonic spelling", () => {
  const r = scoreSong(["C", "G", "Am", "F"], ["C:maj", "G", "Am7", "Fmaj7"]);
  assert.equal(r.exact, true);
  assert.equal(scoreSong(["Ab", "Fm"], ["G#", "Fm"]).exact, true);
});

test("a right shape in the wrong key reports the shift", () => {
  const r = scoreSong(["C", "G", "Am", "F"], ["D", "A", "Bm", "G"]);
  assert.equal(r.exact, false);
  assert.equal(r.shift, 2);
});

test("prefix counts leading matches; a wrong quality breaks the run", () => {
  const r = scoreSong(["A", "E", "F#m", "D"], ["A", "C#m", "F#m", "D"]);
  assert.equal(r.prefix, 1);
  assert.equal(r.exact, false);
});

test("foundAt finds the truth opening after a misread intro", () => {
  // Stand By Me: a bass-only intro is misread, then the real A F#m D E loop starts.
  const got = ["F#m", "E", "A", "F#m", "D", "E", "A"];
  const r = scoreSong(["A", "F#m", "D", "E"], got);
  assert.equal(r.exact, false);
  assert.equal(r.foundAt, 2);
});

test("foundAt is 0 for an exact opening and null when the clip never plays it", () => {
  assert.equal(scoreSong(["C", "G", "Am", "F"], ["C", "G", "Am", "F"]).foundAt, 0);
  assert.equal(scoreSong(["F", "C", "F", "Bb"], ["C", "Dm", "Bb", "Dm", "G", "C"]).foundAt, null);
});

test("foundAt needs the whole truth run, not part of it", () => {
  assert.equal(scoreSong(["A", "F#m", "D", "E"], ["A", "F#m", "D", "G"]).foundAt, null);
});

test("summarise counts failures separately", () => {
  const s = summarise([
    { score: { exact: true, prefix: 4, of: 4, shift: null, foundAt: 0 } },
    { score: { exact: false, prefix: 0, of: 4, shift: null, foundAt: 2 } },
    { score: null },
  ]);
  assert.deepEqual(s, { songs: 3, failed: 1, exact: 1, foundInClip: 2, firstChord: 1, wrongKeyRightShape: 0, meanPrefix: 0.5 });
});
