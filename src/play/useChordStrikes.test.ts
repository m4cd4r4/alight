// Characterization tests for the strike/suppress choreography extracted from
// PlayView. These pin the fixed edge cases (first-chord double-strike, silent
// Start, replay-after-end...) that previously existed only as untested code.

import assert from "node:assert/strict";
import test from "node:test";
import { useChordStrikes, type ChordStrikesOptions } from "./useChordStrikes.ts";
import { renderHook } from "./test-utils.ts";

function harness(initial?: Partial<ChordStrikesOptions>) {
  const struck: string[][] = [];
  let restarted = 0;
  const base: ChordStrikesOptions = {
    index: 0,
    notes: ["C4", "E4", "G4"],
    isPlaying: false,
    strike: (notes) => struck.push(notes),
    restart: () => {
      restarted++;
    },
    ...initial,
  };
  const h = renderHook(useChordStrikes, base);
  return {
    h,
    struck,
    restarts: () => restarted,
    update(patch: Partial<ChordStrikesOptions>) {
      Object.assign(base, patch);
      h.rerender({ ...base });
    },
  };
}

test("no strike on initial mount", () => {
  const { struck, h } = harness();
  assert.equal(struck.length, 0);
  h.unmount();
});

test("strikes on an index change (a real chord onset)", () => {
  const t = harness();
  t.update({ index: 1, notes: ["F4", "A4", "C5"] });
  assert.deepEqual(t.struck, [["F4", "A4", "C5"]]);
  t.h.unmount();
});

test("does NOT strike when only the notes change (re-voice of the same chord)", () => {
  const t = harness();
  t.update({ notes: ["C3", "E3", "G3"] }); // transpose/voicing changed, index did not
  assert.equal(t.struck.length, 0);
  t.h.unmount();
});

test("play-start strikes the current chord once, with no double-strike from the onset effect", () => {
  const t = harness();
  t.update({ isPlaying: true });
  assert.equal(t.struck.length, 1, "the just-started strike");
  // The clock now advances to the next chord: exactly one more strike.
  t.update({ index: 1, notes: ["F4", "A4", "C5"] });
  assert.equal(t.struck.length, 2);
  t.h.unmount();
});

test("pausing and resuming on the same chord re-strikes it (justStarted fires again)", () => {
  const t = harness();
  t.update({ isPlaying: true });
  t.update({ isPlaying: false });
  t.update({ isPlaying: true });
  assert.equal(t.struck.length, 2);
  t.h.unmount();
});

test("onRestart at the first chord strikes it explicitly (index will not change)", () => {
  const t = harness();
  t.h.result.onRestart();
  assert.equal(t.restarts(), 1);
  assert.equal(t.struck.length, 1);
  t.h.unmount();
});

test("onRestart from mid-song does not strike directly - the index change does", () => {
  const t = harness();
  t.update({ index: 3 });
  t.struck.length = 0;
  t.h.result.onRestart();
  assert.equal(t.restarts(), 1);
  assert.equal(t.struck.length, 0, "no explicit strike from mid-song");
  t.update({ index: 0, notes: ["C4", "E4", "G4"] }); // the restart lands
  assert.equal(t.struck.length, 1, "the onset strike for chord 0");
  t.h.unmount();
});

test("onStart from mid-song is a silent reset - the resulting index change is suppressed", () => {
  const t = harness();
  t.update({ index: 3 });
  t.struck.length = 0;
  t.h.result.onStart();
  t.update({ index: 0, notes: ["C4", "E4", "G4"] }); // the reset lands, silently
  assert.equal(t.struck.length, 0);
  // Suppression is one-shot: the next real onset strikes again.
  t.update({ index: 1, notes: ["F4", "A4", "C5"] });
  assert.equal(t.struck.length, 1);
  t.h.unmount();
});

test("skipStrike: an onset the scheduler already sounded is not re-struck, one-shot", () => {
  const scheduled = new Set([1]);
  const t = harness({
    skipStrike: (i) => scheduled.delete(i),
  });
  t.update({ index: 1, notes: ["F4", "A4", "C5"] });
  assert.equal(t.struck.length, 0, "the scheduler owned this onset");
  t.update({ index: 2, notes: ["G4", "B4", "D5"] });
  assert.equal(t.struck.length, 1, "unscheduled onsets still strike");
  t.h.unmount();
});

test("onStart at the first chord suppresses nothing (no change is coming)", () => {
  const t = harness();
  t.h.result.onStart();
  assert.equal(t.restarts(), 1);
  t.update({ index: 1, notes: ["F4", "A4", "C5"] }); // next onset must still sound
  assert.equal(t.struck.length, 1);
  t.h.unmount();
});
