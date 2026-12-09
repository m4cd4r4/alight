// Characterization tests for usePlayAlong - the play-along clock had zero
// coverage while being the most intricate stateful code in the app (V1 review).
// These pin today's behaviour across all three modes (timed / manual / figure)
// before the V2 rebuild leans on it.

import assert from "node:assert/strict";
import test, { beforeEach, afterEach, mock } from "node:test";
import type { Timeline } from "../music/timeline.ts";
import { usePlayAlong, type FigureClock } from "./usePlayAlong.ts";
import { act, FrameClock, renderHook } from "./test-utils.ts";

// 4 chords, 2s each, 8s song, 120 BPM analysis beats.
function makeTimeline(): Timeline {
  const symbols = ["C", "F", "G", "Am"];
  return {
    duration: 8,
    chords: symbols.map((symbol, i) => ({ symbol, start: i * 2, end: (i + 1) * 2 })),
    lyrics: [],
    beats: { bpm: 120, times: [0, 0.5, 1, 1.5], timeSignature: "4/4" },
    source: "analysis",
  };
}

interface Props {
  timeline: Timeline | null;
  count: number;
  figure?: FigureClock | null;
}
const run = (p: Props) => renderHook(({ timeline, count, figure }: Props) => usePlayAlong(timeline, count, figure), p);

const clock = new FrameClock();
beforeEach(() => clock.install());
afterEach(() => {
  clock.uninstall();
  mock.timers.reset();
});

// ---- manual mode -------------------------------------------------------------

test("manual: seeds the default tempo, canPlay, index steps and wraps", () => {
  const h = run({ timeline: null, count: 4 });
  assert.equal(h.result.timed, false);
  assert.equal(h.result.bpm, 90, "DEFAULT_MANUAL_BPM seeds manual songs");
  assert.equal(h.result.canPlay, true);
  act(() => h.result.next());
  act(() => h.result.next());
  assert.equal(h.result.activeIndex, 2);
  act(() => h.result.prev());
  assert.equal(h.result.activeIndex, 1);
  act(() => h.result.goTo(3));
  assert.equal(h.result.activeIndex, 3);
  act(() => h.result.next());
  assert.equal(h.result.activeIndex, 0, "next wraps past the end");
  act(() => h.result.prev());
  assert.equal(h.result.activeIndex, 3, "prev wraps before the start");
  act(() => h.result.goTo(-1));
  assert.equal(h.result.activeIndex, 3, "goTo normalises negative indices");
  h.unmount();
});

test("manual: auto-advance steps one chord per 4/4 bar at the tempo, ends on the last chord", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = run({ timeline: null, count: 3 });
  act(() => h.result.togglePlay());
  assert.equal(h.result.isPlaying, true);
  const barMs = (60_000 / 90) * 4; // ~2667ms per bar at the seeded 90 BPM
  act(() => mock.timers.tick(barMs + 1));
  assert.equal(h.result.activeIndex, 1);
  act(() => mock.timers.tick(barMs + 1));
  assert.equal(h.result.activeIndex, 2);
  act(() => mock.timers.tick(barMs + 1));
  assert.equal(h.result.activeIndex, 2, "stops on the last chord");
  assert.equal(h.result.isPlaying, false);
  assert.equal(h.result.ended, true, "running out marks the song complete");
  h.unmount();
});

test("manual: a 3/4 song holds each chord for a three-beat bar, and counts in three", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = renderHook(() => usePlayAlong(null, 3, null, 3), {});
  act(() => h.result.setCountInEnabled(true));
  act(() => h.result.togglePlay());
  assert.equal(h.result.countdown, 3, "one bar of count-in in 3/4");
  const beatMs = 60_000 / 90;
  act(() => mock.timers.tick(beatMs * 3 + 1));
  assert.equal(h.result.isPlaying, true);
  act(() => mock.timers.tick(beatMs * 3 + 1));
  assert.equal(h.result.activeIndex, 1, "advanced after three beats, not four");
  act(() => mock.timers.tick(beatMs * 2));
  assert.equal(h.result.activeIndex, 1);
  act(() => mock.timers.tick(beatMs + 2));
  assert.equal(h.result.activeIndex, 2);
  h.unmount();
});

test("manual: the A-B loop cycles inside the range while playing", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = run({ timeline: null, count: 5 });
  act(() => h.result.goTo(1));
  act(() => h.result.setLoopStart());
  act(() => h.result.goTo(2));
  act(() => h.result.setLoopEnd());
  assert.deepEqual(h.result.loop, { start: 1, end: 2 });
  act(() => h.result.togglePlay());
  const barMs = (60_000 / 90) * 4;
  act(() => mock.timers.tick(barMs + 1)); // 2 -> wraps to loop start
  assert.equal(h.result.activeIndex, 1);
  act(() => mock.timers.tick(barMs + 1));
  assert.equal(h.result.activeIndex, 2);
  act(() => h.result.clearLoop());
  assert.equal(h.result.loop, null);
  h.unmount();
});

// ---- manual mode, broken chords (several steps per chord) --------------------

interface SubProps {
  count: number;
  sub: number;
}
const runSub = (p: SubProps) =>
  renderHook(({ count, sub }: SubProps) => usePlayAlong(null, count, null, 3, sub), p);

test("broken chords: a chord still lasts one bar, split into one step per beat", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = runSub({ count: 6, sub: 3 }); // 2 chords in 3/4
  assert.equal(h.result.bpm, 90, "same tempo as block auto-play");
  act(() => h.result.togglePlay());
  const beatMs = 60_000 / 90;
  for (let step = 1; step <= 5; step++) {
    act(() => mock.timers.tick(beatMs + 1));
    assert.equal(h.result.activeIndex, step, `one step per beat (step ${step})`);
  }
  assert.equal(h.result.isPlaying, true);
  act(() => mock.timers.tick(beatMs + 1));
  assert.equal(h.result.ended, true, "ends after the same two bars a block song takes");
  assert.equal(h.result.activeIndex, 5, "stops on the last step");
  h.unmount();
});

test("broken chords: toggling keeps the chord, the tempo and a loop (in chord units)", () => {
  const h = runSub({ count: 4, sub: 1 });
  act(() => h.result.tap());
  clock.frame(500);
  act(() => h.result.tap());
  assert.equal(h.result.bpm, 120);
  act(() => h.result.goTo(1));
  act(() => h.result.setLoopStart());
  act(() => h.result.goTo(2));
  act(() => h.result.setLoopEnd());
  assert.deepEqual(h.result.loop, { start: 1, end: 2 });

  h.rerender({ count: 12, sub: 3 }); // broken chords on, 3/4
  assert.equal(h.result.activeIndex, 6, "chord 2 -> its first step");
  assert.equal(h.result.bpm, 120, "the tempo is not reseeded");
  assert.deepEqual(h.result.loop, { start: 1, end: 2 }, "the loop still reads in chords");

  act(() => h.result.goTo(8)); // third note of chord 2
  h.rerender({ count: 4, sub: 1 }); // off again
  assert.equal(h.result.activeIndex, 2, "back to the chord that note belongs to");
  assert.deepEqual(h.result.loop, { start: 1, end: 2 });
  h.unmount();
});

test("broken chords: Set A / Set B take the chord the playhead is in, and the loop wraps the whole bars", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = runSub({ count: 12, sub: 3 });
  act(() => h.result.goTo(4)); // middle of chord 1
  act(() => h.result.setLoopStart());
  act(() => h.result.goTo(7)); // middle of chord 2
  act(() => h.result.setLoopEnd());
  assert.deepEqual(h.result.loop, { start: 1, end: 2 });
  act(() => h.result.togglePlay());
  const beatMs = 60_000 / 90;
  act(() => mock.timers.tick(beatMs + 1)); // step 8, the last note of chord 2
  assert.equal(h.result.activeIndex, 8);
  act(() => mock.timers.tick(beatMs + 1)); // wraps to the first step of chord 1
  assert.equal(h.result.activeIndex, 3);
  h.unmount();
});

test("manual: tap-tempo needs two taps and clamps into 30..300 BPM", () => {
  const h = run({ timeline: null, count: 4 });
  act(() => h.result.tap());
  assert.equal(h.result.bpm, 90, "one tap changes nothing");
  clock.frame(500); // advance performance.now by 500ms
  act(() => h.result.tap());
  assert.equal(h.result.bpm, 120, "500ms apart = 120 BPM");
  clock.frame(50);
  act(() => h.result.tap());
  assert.ok(h.result.bpm <= 300, "clamped to MAX_BPM");
  h.unmount();
});

test("count-in: ticks down the beats, then starts the clock", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const h = run({ timeline: null, count: 4 });
  act(() => h.result.setCountInEnabled(true));
  act(() => h.result.togglePlay());
  assert.equal(h.result.countingIn, true);
  assert.equal(h.result.countdown, 4);
  assert.equal(h.result.isPlaying, false, "the real clock waits for the count");
  const beatMs = 60_000 / 90;
  act(() => mock.timers.tick(beatMs + 1));
  assert.equal(h.result.countdown, 3);
  act(() => mock.timers.tick(3 * beatMs + 3));
  assert.equal(h.result.countingIn, false);
  assert.equal(h.result.isPlaying, true, "count done - playback begins");
  // Toggling during play pauses as usual.
  act(() => h.result.togglePlay());
  assert.equal(h.result.isPlaying, false);
  h.unmount();
});

// ---- figure mode -------------------------------------------------------------

test("figure: seeds the figure default tempo and dwells per step's beat length", () => {
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  const figure: FigureClock = { stepBeats: [1, 2, 1] };
  const h = run({ timeline: null, count: 3, figure });
  assert.equal(h.result.bpm, 60, "DEFAULT_FIGURE_BPM");
  act(() => h.result.togglePlay());
  act(() => mock.timers.tick(1001)); // step 0 dwells 1 beat = 1000ms at 60 BPM
  assert.equal(h.result.activeIndex, 1);
  act(() => mock.timers.tick(1001));
  assert.equal(h.result.activeIndex, 1, "step 1 dwells 2 beats - not done yet");
  act(() => mock.timers.tick(1000));
  assert.equal(h.result.activeIndex, 2);
  h.unmount();
});

test("figure: a per-song bpm overrides the figure default", () => {
  const h = run({ timeline: null, count: 3, figure: { stepBeats: [1, 1, 1], bpm: 84 } });
  assert.equal(h.result.bpm, 84);
  h.unmount();
});

// ---- timed mode --------------------------------------------------------------

test("timed: the rAF clock advances currentTime and derives activeIndex", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  assert.equal(h.result.timed, true);
  assert.equal(h.result.bpm, 120, "seeded from the analysis beats");
  act(() => h.result.togglePlay());
  assert.equal(h.result.isPlaying, true);
  clock.frames(25, 100); // 2.5s of 100ms frames
  assert.equal(h.result.activeIndex, 1, "2.5s into 2s-per-chord");
  clock.frames(20, 100); // to 4.5s
  assert.equal(h.result.activeIndex, 2);
  h.unmount();
});

test("timed: a frame that arrives late (hidden tab, sleeping screen) does not skip the song ahead", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.togglePlay());
  clock.frames(10, 100); // 1s in, chord 0 of 4
  clock.frame(60_000); // rAF stops while the page is hidden; the first frame back carries the gap
  assert.equal(h.result.ended, false, "the song did not run out while nobody was watching");
  assert.equal(h.result.isPlaying, true);
  assert.equal(h.result.activeIndex, 0, "still on the chord the player left");
  assert.ok(h.result.getCurrentTime() < 1.5, `playhead at ${h.result.getCurrentTime()}s`);
  h.unmount();
});

test("timed: speed scales the clock", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.setSpeed(0.5));
  act(() => h.result.togglePlay());
  clock.frames(30, 100); // 3s of wall time = 1.5s of song at 0.5x
  assert.equal(h.result.activeIndex, 0);
  clock.frames(12, 100); // 4.2s wall = 2.1s song
  assert.equal(h.result.activeIndex, 1);
  h.unmount();
});

test("timed: reaching the end stops, marks ended, and Play replays from the top", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.togglePlay());
  clock.frames(85, 100); // past the 8s duration
  assert.equal(h.result.isPlaying, false);
  assert.equal(h.result.ended, true);
  assert.equal(h.result.activeIndex, 3, "clamped at the last chord");
  act(() => h.result.togglePlay()); // replay-after-end
  assert.equal(h.result.ended, false);
  assert.equal(h.result.activeIndex, 0, "replay starts from the top");
  assert.equal(h.result.isPlaying, true);
  h.unmount();
});

test("timed: next/prev/goTo seek to chord starts; restart returns to 0", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.next());
  assert.equal(h.result.activeIndex, 1);
  act(() => h.result.goTo(3));
  assert.equal(h.result.activeIndex, 3);
  act(() => h.result.next());
  assert.equal(h.result.activeIndex, 3, "next clamps at the last chord (timed does not wrap)");
  act(() => h.result.prev());
  assert.equal(h.result.activeIndex, 2);
  act(() => h.result.restart());
  assert.equal(h.result.activeIndex, 0);
  h.unmount();
});

test("timed: the A-B loop wraps playback across the loop end", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.goTo(1));
  act(() => h.result.setLoopStart());
  act(() => h.result.goTo(2));
  act(() => h.result.setLoopEnd());
  act(() => h.result.togglePlay());
  // From chord 2's start (4s), chord 2 ends at 6s; crossing it wraps to chord 1 (2s).
  clock.frames(21, 100); // 4s -> ~6.1s crosses the loop end
  assert.equal(h.result.activeIndex, 1, "wrapped to the loop start");
  h.unmount();
});

test("a new song resets the playhead, loop, and tempo seed", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  act(() => h.result.togglePlay());
  clock.frames(25, 100);
  act(() => h.result.setLoopStart());
  h.rerender({ timeline: null, count: 3 });
  assert.equal(h.result.timed, false);
  assert.equal(h.result.isPlaying, false);
  assert.equal(h.result.activeIndex, 0);
  assert.equal(h.result.loop, null);
  assert.equal(h.result.bpm, 90, "reseeded for the manual song");
  h.unmount();
});

test("timed: getCurrentTime advances smoothly without committing per-frame state", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  assert.equal(h.result.getCurrentTime(), 0);
  act(() => h.result.togglePlay());
  clock.frames(5, 100);
  assert.ok(Math.abs(h.result.getCurrentTime() - 0.5) < 1e-9, "0.5s after five 100ms frames");
  assert.equal(h.result.activeIndex, 0, "still inside chord 0 - no index change");
  h.unmount();
});

test("timed: lyricIndex follows the lyric lines and updates on seek while paused", () => {
  const tl = makeTimeline();
  tl.lyrics = [
    { time: 1, text: "line one" },
    { time: 5, text: "line two" },
  ];
  const h = run({ timeline: tl, count: 4 });
  assert.equal(h.result.lyricIndex, -1, "before the first line");
  act(() => h.result.togglePlay());
  clock.frames(15, 100); // 1.5s
  assert.equal(h.result.lyricIndex, 0);
  clock.frames(40, 100); // 5.5s
  assert.equal(h.result.lyricIndex, 1);
  act(() => h.result.togglePlay()); // pause
  act(() => h.result.goTo(0)); // seek to 0s while paused
  assert.equal(h.result.lyricIndex, -1, "seek re-derives the lyric index immediately");
  h.unmount();
});

test("bpm 0 analysis: timed playback still runs (bpm only feeds the metronome readout)", () => {
  const tl = makeTimeline();
  tl.beats = { bpm: 0, times: [0, 0.5], timeSignature: null };
  const h = run({ timeline: tl, count: 4 });
  assert.equal(h.result.bpm, 0);
  assert.equal(h.result.canPlay, true, "timed songs can always play");
  act(() => h.result.togglePlay());
  clock.frames(25, 100);
  assert.equal(h.result.activeIndex, 1);
  h.unmount();
});

// ---- callback identity ---------------------------------------------------------

// PlayView hands goTo to a memoised chord strip. If goTo changed on every step
// of the playhead, every card in the strip would redraw with it.
test("goTo keeps its identity while the playhead, tempo and loop change", () => {
  const h = run({ timeline: null, count: 4 });
  const goTo = h.result.goTo;
  act(() => h.result.next());
  act(() => h.result.setLoopStart());
  act(() => h.result.setSpeed(0.5));
  act(() => h.result.tap());
  assert.equal(h.result.activeIndex, 1);
  assert.equal(h.result.goTo, goTo);
  h.unmount();
});

test("goTo keeps its identity as a timed clock advances the chord", () => {
  const h = run({ timeline: makeTimeline(), count: 4 });
  const goTo = h.result.goTo;
  act(() => h.result.togglePlay());
  clock.frames(30, 100);
  assert.ok(h.result.activeIndex >= 1, "the clock moved the chord");
  assert.equal(h.result.goTo, goTo);
  h.unmount();
});
