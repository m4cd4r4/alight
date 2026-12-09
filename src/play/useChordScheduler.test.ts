// Tests for the timed-onset look-ahead scheduler: onsets entering the 120ms
// window are struck by an armed timer at (onset - ENGINE_LEAD_MS), recorded so
// the render-driven onset effect can skip them, and a backward seek re-arms the
// watermark so the A-B loop keeps sounding.

import assert from "node:assert/strict";
import test, { beforeEach, afterEach, mock } from "node:test";
import type { TimedChord } from "../music/timeline.ts";
import { useChordScheduler, type ChordSchedulerOptions } from "./useChordScheduler.ts";
import { FrameClock, renderHook } from "./test-utils.ts";

const CHORDS: TimedChord[] = ["C", "F", "G", "Am"].map((symbol, i) => ({
  symbol,
  start: i * 2,
  end: (i + 1) * 2,
}));

const clock = new FrameClock();
beforeEach(() => {
  clock.install();
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
});
afterEach(() => {
  mock.timers.reset();
  clock.uninstall();
});

function harness(songTime: { t: number }, over?: Partial<ChordSchedulerOptions>) {
  const struck: { index: number; notes: string[] }[] = [];
  const opts: ChordSchedulerOptions = {
    enabled: true,
    playing: true,
    chords: CHORDS,
    getCurrentTime: () => songTime.t,
    speed: 1,
    loopEndTime: Infinity,
    notesFor: (i) => [`note-of-${i}`],
    strike: (notes) => struck.push({ index: -1, notes }),
    ...over,
  };
  const h = renderHook(useChordScheduler, opts);
  return { h, struck, opts };
}

test("an onset entering the look-ahead window is struck just before it lands", () => {
  const songTime = { t: 1.95 }; // chord 1 starts at 2.0 - inside the 120ms window
  const { h, struck } = harness(songTime);
  assert.equal(struck.length, 0, "armed, not yet fired");
  mock.timers.tick(29); // delay = 50ms - 20ms lead = 30ms
  assert.equal(struck.length, 0);
  songTime.t = 1.98;
  mock.timers.tick(2);
  assert.equal(struck.length, 1, "fired at onset - engine lead");
  assert.deepEqual(struck[0].notes, ["note-of-1"]);
  assert.equal(h.result.wasScheduled(1), true, "recorded for the onset effect to skip");
  assert.equal(h.result.wasScheduled(1), false, "consumed on read");
  h.unmount();
});

test("onsets at or behind the playhead are not scheduled (play-start strike owns them)", () => {
  const songTime = { t: 2.0 }; // exactly on chord 1's onset
  const { h, struck } = harness(songTime);
  mock.timers.tick(200);
  assert.equal(struck.length, 0, "nothing within (2.0, 2.12]");
  h.unmount();
});

test("polling schedules each onset exactly once as the clock advances", () => {
  const songTime = { t: 1.9 };
  const { h, struck } = harness(songTime);
  // Walk the clock forward in 25ms polls to just past the onset.
  for (let i = 0; i < 10; i++) {
    songTime.t += 0.025;
    mock.timers.tick(25);
  }
  assert.equal(struck.length, 1, "one strike for the one onset crossed");
  h.unmount();
});

test("a backward seek (A-B loop wrap) re-arms the watermark and the onset fires again", () => {
  const songTime = { t: 1.95 };
  const { h, struck } = harness(songTime);
  songTime.t = 2.0;
  mock.timers.tick(50); // chord 1 struck
  assert.equal(struck.length, 1);
  songTime.t = 1.0; // the A-B wrap jumps back a whole chord (> SEEK_RESET)
  mock.timers.tick(25); // next poll re-arms the watermark
  for (let i = 0; i < 45; i++) {
    songTime.t += 0.025; // play forward across the onset again
    mock.timers.tick(25);
  }
  assert.equal(struck.length, 2, "the wrapped-to onset sounds again");
  h.unmount();
});

test("a forward seek does not machine-gun the skipped chords", () => {
  const songTime = { t: 0.5 }; // inside chord 0
  const { h, struck } = harness(songTime);
  mock.timers.tick(50); // watermark settled around 0.62
  songTime.t = 6.5; // user taps chord 3 in the strip (skips onsets 2.0, 4.0, 6.0)
  mock.timers.tick(200);
  assert.equal(struck.length, 0, "skipped onsets are behind the playhead - the seek's own index-change strike owns the destination");
  h.unmount();
});

test("the unreachable chord past an A-B loop end is never armed", () => {
  const songTime = { t: 3.9 }; // looping chords 0-1; loop end = 4.0, chord 2 starts at 4.0
  const { h, struck } = harness(songTime, { loopEndTime: 4.0 });
  mock.timers.tick(120); // without the cap, chord 2's onset would arm and fire
  assert.equal(struck.length, 0, "the clock wraps at 4.0 - chord 2 must not sound");
  songTime.t = 0.1; // the wrap lands back in the loop
  mock.timers.tick(25);
  for (let i = 0; i < 80; i++) {
    songTime.t += 0.025; // play forward to chord 1's onset (2.0)
    mock.timers.tick(25);
  }
  assert.equal(struck.length, 1, "in-loop onsets still schedule after the wrap");
  assert.deepEqual(struck[0].notes, ["note-of-1"]);
  h.unmount();
});

test("speed scales the fire delay", () => {
  const songTime = { t: 1.95 };
  const { h, struck } = harness(songTime, { speed: 0.5 });
  // 0.05s of song at 0.5x = 100ms of wall time; minus the 20ms engine lead.
  mock.timers.tick(75);
  assert.equal(struck.length, 0);
  mock.timers.tick(10);
  assert.equal(struck.length, 1);
  h.unmount();
});

test("disabled or paused arms nothing, and pending timers are cancelled on pause", () => {
  const songTime = { t: 1.95 };
  const off = harness(songTime, { enabled: false });
  mock.timers.tick(200);
  assert.equal(off.struck.length, 0);
  off.h.unmount();

  const t = harness(songTime);
  t.h.rerender({ ...t.opts, playing: false }); // pause before the armed timer fires
  mock.timers.tick(200);
  assert.equal(t.struck.length, 0, "pause cancelled the pending strike");
  t.h.unmount();
});

test("wasScheduled expires after the TTL", () => {
  const songTime = { t: 1.95 };
  const { h, struck } = harness(songTime);
  songTime.t = 2.0;
  mock.timers.tick(50);
  assert.equal(struck.length, 1);
  clock.frame(400); // advance performance.now past STRUCK_TTL_MS
  assert.equal(h.result.wasScheduled(1), false, "stale entries do not suppress");
  h.unmount();
});
