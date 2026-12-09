import { test } from "node:test";
import assert from "node:assert/strict";
import type { KV } from "./recent.ts";
import {
  decide,
  finishSong,
  FRESH,
  FULL,
  isComplete,
  isShown,
  loadReveal,
  parseReveal,
  PANEL_FEATURES,
  restartIntro,
  REVEAL_KEY,
  REVEAL_ORDER,
  saveReveal,
  setShowAll,
  startTrack,
  TOTAL,
  trackFinish,
  type FinishTrack,
} from "./reveal.ts";

function fakeStore(initial: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
  };
}

const HISTORY_LAST = JSON.stringify({ songs: [], searches: [], last: { title: "Twinkle", artist: "Trad", libraryId: "twinkle" } });
const HISTORY_SONGS = JSON.stringify({
  songs: [{ title: "A", artist: "B", capoNote: "", chords: ["C"], timed: null }],
  searches: [],
  last: null,
});
const SEARCHES_ONLY = JSON.stringify({ songs: [], searches: ["hello"], last: null });

test("the reveal order has 6-10 steps, each feature once", () => {
  assert.ok(TOTAL >= 6 && TOTAL <= 10);
  assert.equal(new Set(REVEAL_ORDER).size, TOTAL);
  for (const f of PANEL_FEATURES) assert.ok(REVEAL_ORDER.includes(f));
});

test("a new device starts at the base and stores the decision", () => {
  const store = fakeStore();
  const s = loadReveal(store);
  assert.deepEqual(s, FRESH);
  for (const f of REVEAL_ORDER) assert.equal(isShown(s, f), false);
  assert.deepEqual(parseReveal(store.data[REVEAL_KEY]), FRESH);
});

test("searches alone are not song history", () => {
  assert.deepEqual(loadReveal(fakeStore({ "alight:recent": SEARCHES_ONLY })), FRESH);
});

test("a device with history (last played, or looked-up songs) gets everything", () => {
  for (const recent of [HISTORY_LAST, HISTORY_SONGS]) {
    const store = fakeStore({ "alight:recent": recent });
    const s = loadReveal(store);
    assert.ok(isComplete(s));
    for (const f of REVEAL_ORDER) assert.equal(isShown(s, f), true);
    assert.ok(isComplete(parseReveal(store.data[REVEAL_KEY])!));
  }
});

test("the decision is made once: history arriving later never changes it", () => {
  const store = fakeStore();
  loadReveal(store);
  store.data["alight:recent"] = HISTORY_LAST;
  assert.deepEqual(loadReveal(store), FRESH);
});

test("a finished song reveals exactly one feature, in order", () => {
  let s = FRESH;
  for (let i = 0; i < TOTAL; i++) {
    const r = finishSong(s);
    assert.equal(r.revealed, REVEAL_ORDER[i]);
    assert.equal(r.state.level, i + 1);
    assert.equal(isShown(r.state, REVEAL_ORDER[i]), true);
    if (i + 1 < TOTAL) assert.equal(isShown(r.state, REVEAL_ORDER[i + 1]), false);
    s = r.state;
  }
  assert.ok(isComplete(s));
  const after = finishSong(s);
  assert.equal(after.revealed, null);
  assert.equal(after.state, s);
});

test("show everything shows all, keeps the place, and stops reveals while on", () => {
  const s = { level: 2, showAll: false };
  const on = setShowAll(s, true);
  for (const f of REVEAL_ORDER) assert.equal(isShown(on, f), true);
  assert.equal(finishSong(on).revealed, null);
  const off = setShowAll(on, false);
  assert.deepEqual(off, s);
});

test("start the intro again goes back to the base", () => {
  const r = restartIntro();
  assert.deepEqual(r, FRESH);
  for (const f of REVEAL_ORDER) assert.equal(isShown(r, f), false);
  const store = fakeStore({ "alight:recent": HISTORY_LAST });
  saveReveal(r, store);
  assert.deepEqual(loadReveal(store), FRESH, "a reset sticks even with history");
});

test("corrupt stored state shows everything; odd levels are clamped", () => {
  for (const raw of ["{", "null", "[]", '"x"', '{"level":"2"}', '{"level":NaN}', "{}"]) {
    assert.deepEqual(parseReveal(raw), FULL, raw);
  }
  assert.equal(parseReveal('{"level":99}')!.level, TOTAL);
  assert.equal(parseReveal('{"level":-3}')!.level, 0);
  assert.equal(parseReveal('{"level":2.7}')!.level, 2);
  assert.equal(parseReveal('{"level":2,"showAll":"yes"}')!.showAll, false);
  assert.deepEqual(loadReveal(fakeStore({ [REVEAL_KEY]: "not json" })), FULL);
});

test("blocked storage shows everything and never throws", () => {
  const throwing: KV = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("SecurityError"); },
  };
  assert.deepEqual(loadReveal(throwing), FULL);
  assert.deepEqual(loadReveal(null), FULL);
  assert.doesNotThrow(() => saveReveal(FRESH, throwing));
  assert.doesNotThrow(() => saveReveal(FRESH, null));
  const readOnly: KV = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } };
  assert.deepEqual(loadReveal(readOnly), FULL, "a decision that cannot be stored shows everything");
});

test("decide reads unreadable history as none", () => {
  assert.deepEqual(decide("{oops"), FRESH);
  assert.deepEqual(decide(null), FRESH);
});

// ---- finish detection ----

function run(t: FinishTrack, moves: [number, boolean?][], count: number): number {
  let finishes = 0;
  for (const [idx, ended = false] of moves) {
    const r = trackFinish(t, idx, count, ended);
    t = r.track;
    if (r.finished) finishes++;
  }
  return finishes;
}

test("stepping forward onto the last step finishes the song once", () => {
  assert.equal(run(startTrack(0, 4), [[1], [2], [3]], 4), 1);
});

test("playback onto the last step then the end card counts once", () => {
  assert.equal(run(startTrack(0, 4), [[1], [2], [3], [3, true]], 4), 1);
});

test("playback that jumps straight to the end still counts", () => {
  assert.equal(run(startTrack(0, 8), [[3], [7, true]], 8), 1);
});

test("going back one and forward again does not count twice", () => {
  assert.equal(run(startTrack(0, 4), [[1], [2], [3], [2], [3], [2], [3]], 4), 1);
});

test("a second pass from the start counts again", () => {
  assert.equal(run(startTrack(0, 4), [[1], [2], [3], [0], [1], [2], [3]], 4), 2);
});

test("jumping to the last step, or wrapping back to it, does not count", () => {
  assert.equal(run(startTrack(0, 4), [[3]], 4), 0, "jump from the start");
  assert.equal(run(startTrack(1, 4), [[0], [3]], 4), 0, "previous from the first step wraps to the last");
});

test("a change in step count (broken chords on or off) is not a finish", () => {
  let t = startTrack(30, 32);
  const r = trackFinish(t, 7, 8, false);
  assert.equal(r.finished, false);
  t = startTrack(6, 32);
  assert.equal(trackFinish(t, 7, 8, false).finished, false);
});

test("a one-step song finishes only by playback", () => {
  assert.equal(run(startTrack(0, 1), [[0], [0, true]], 1), 1);
});

test("no change on a re-render at the same place", () => {
  const t = startTrack(3, 4, true);
  assert.equal(trackFinish(t, 3, 4, true).finished, false);
});
