// Run with: npm test  (Node's built-in runner; Node strips the TS types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { beatsBetween, beatsPerBarFromSig, downbeatIndices, extendBeats, tempoBeatsBetween } from "./scheduler.ts";

const everyNth = (n: number) => (i: number) => i % n === 0;

test("beatsPerBarFromSig parses the numerator, defaults to 4", () => {
  assert.equal(beatsPerBarFromSig("4/4"), 4);
  assert.equal(beatsPerBarFromSig("3/4"), 3);
  assert.equal(beatsPerBarFromSig("6/8"), 6);
  assert.equal(beatsPerBarFromSig(null), 4);
  assert.equal(beatsPerBarFromSig(""), 4);
  assert.equal(beatsPerBarFromSig("garbage"), 4);
});

test("beatsBetween returns only beats in (after, until], accenting via the predicate", () => {
  const times = [0, 0.5, 1.0, 1.5, 2.0]; // 4/4 at 120bpm
  const ticks = beatsBetween(times, 0.4, 1.5, everyNth(4));
  assert.deepEqual(
    ticks.map((t) => t.time),
    [0.5, 1.0, 1.5],
    "lower bound exclusive, upper inclusive",
  );
  // index 0 (time 0) is the only downbeat here and it's outside the window.
  assert.deepEqual(ticks.map((t) => t.accent), [false, false, false]);
});

test("beatsBetween accents whatever the predicate marks a downbeat", () => {
  const times = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5];
  const ticks = beatsBetween(times, -1, 100, everyNth(4));
  assert.deepEqual(
    ticks.filter((t) => t.accent).map((t) => t.time),
    [0, 2.0], // indices 0 and 4
  );
});

test("beatsBetween never re-emits a beat across abutting windows", () => {
  const times = [0, 0.5, 1.0, 1.5];
  const first = beatsBetween(times, -1, 0.5, everyNth(4)).map((t) => t.time);
  const second = beatsBetween(times, 0.5, 1.5, everyNth(4)).map((t) => t.time);
  assert.deepEqual(first, [0, 0.5]);
  assert.deepEqual(second, [1.0, 1.5]);
  assert.equal(new Set([...first, ...second]).size, 4, "no overlap, no gap");
});

test("downbeatIndices accents the beat nearest each chord start", () => {
  // 80bpm beats every 0.75s; chords change at 0, 1.5, 3, 6 (the demo's shape).
  const beats = [0, 0.75, 1.5, 2.25, 3, 3.75, 4.5, 5.25, 6];
  const chordStarts = [0, 1.5, 3, 6];
  const set = downbeatIndices(beats, chordStarts);
  assert.deepEqual([...set].sort((a, b) => a - b), [0, 2, 4, 8], "beat indices at 0, 1.5, 3, 6s");
});

test("downbeatIndices snaps a slightly-off chord start to the closest beat within tol", () => {
  const beats = [0, 0.75, 1.5, 2.25, 3];
  // chord start 1.53 is 0.03s off beat index 2 (1.5) -> still snaps.
  assert.deepEqual([...downbeatIndices(beats, [1.53])], [2]);
  // chord start 1.0 is 0.25s from the nearest beat -> beyond tol, no accent.
  assert.deepEqual([...downbeatIndices(beats, [1.0], 0.12)], []);
});

test("tempoBeatsBetween emits regular beats anchored at origin", () => {
  // 120bpm -> 0.5s period, origin at t=10, 4/4.
  const ticks = tempoBeatsBetween({ after: 9.9, until: 11.0, period: 0.5, origin: 10, beatsPerBar: 4 });
  assert.deepEqual(
    ticks.map((t) => t.time),
    [10, 10.5, 11.0],
  );
  assert.equal(ticks[0].accent, true, "beat 0 is the downbeat");
  assert.equal(ticks[1].accent, false);
});

test("tempoBeatsBetween respects the exclusive lower / inclusive upper bound", () => {
  const a = tempoBeatsBetween({ after: 0, until: 1.0, period: 0.5, origin: 0, beatsPerBar: 4 });
  // origin beat at 0 is excluded (after is exclusive); 0.5 and 1.0 included.
  assert.deepEqual(a.map((t) => t.time), [0.5, 1.0]);
});

test("tempoBeatsBetween guards a non-positive period", () => {
  assert.deepEqual(tempoBeatsBetween({ after: 0, until: 10, period: 0, origin: 0, beatsPerBar: 4 }), []);
});

test("extendBeats fills from the last beat to the song end at the analysis tempo", () => {
  // 80bpm -> 0.75s; beats stop at 1.5 but the song runs to 4.5.
  assert.deepEqual(extendBeats([0, 0.75, 1.5], 80, 4.5), [0, 0.75, 1.5, 2.25, 3, 3.75, 4.5]);
});

test("extendBeats leaves a covered grid alone and guards empty / zero bpm", () => {
  assert.deepEqual(extendBeats([0, 0.75, 1.5], 80, 1.5), [0, 0.75, 1.5]);
  assert.deepEqual(extendBeats([], 80, 10), []);
  assert.deepEqual(extendBeats([0, 1], 0, 10), [0, 1]);
});
