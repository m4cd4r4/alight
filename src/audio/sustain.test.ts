import { test } from "node:test";
import assert from "node:assert/strict";
import { createHeldKeys, RING, SHORT_TAIL, TAP_MIN, type Sustain } from "./sustain.ts";

/** A clock the test moves, and a record of every strike and when it was told to stop. */
function rig(setting: Sustain = "piano") {
  const s = { now: 10, setting, ready: true, log: [] as { note: string; duration?: number; stops: number[] }[] };
  const keys = createHeldKeys(
    {
      now: () => s.now,
      strike: (note, duration) => {
        if (!s.ready) return null;
        const row = { note, duration, stops: [] as number[] };
        s.log.push(row);
        return (t) => void row.stops.push(t);
      },
    },
    () => s.setting,
  );
  const stops = () => s.log.map((r) => r.stops);
  return { s, keys, stops };
}

test("piano: a MIDI note stops when its key is let go", () => {
  const { s, keys, stops } = rig();
  keys.press("C4", "midi");
  s.now = 10.1;
  assert.deepEqual(stops(), [[]]);
  keys.release("C4", "midi");
  assert.deepEqual(stops(), [[10.1]]);
});

test("piano: a quick tap sounds for a moment, a held one stops with the key", () => {
  const { s, keys, stops } = rig();
  keys.press("C4", "pointer");
  s.now = 10.05;
  keys.release("C4", "pointer");
  keys.press("D4", "keys");
  s.now = 12;
  keys.release("D4", "keys");
  assert.deepEqual(stops(), [[10 + TAP_MIN], [12]]);
});

test("the pedal holds notes let go, until it comes up; a key still down keeps sounding", () => {
  const { s, keys, stops } = rig();
  keys.pedal(true);
  keys.press("C4", "midi");
  keys.press("E4", "midi");
  keys.release("C4", "midi");
  s.now = 13;
  assert.deepEqual(stops(), [[], []]);
  keys.pedal(false);
  assert.deepEqual(stops(), [[13], []]);
  s.now = 14;
  keys.release("E4", "midi");
  assert.deepEqual(stops(), [[13], [14]]);
});

test("a note struck again under the pedal ends the one before it", () => {
  const { s, keys, stops } = rig();
  keys.pedal(true);
  keys.press("C4", "midi");
  keys.release("C4", "midi");
  s.now = 11;
  keys.press("C4", "midi");
  assert.deepEqual(stops(), [[11], []]);
});

test("short: a note goes on a little after the key; the pedal still holds it", () => {
  const { s, keys, stops } = rig("short");
  keys.press("C4", "midi");
  s.now = 11;
  keys.release("C4", "midi");
  keys.pedal(true);
  keys.press("D4", "midi");
  keys.release("D4", "midi");
  s.now = 15;
  assert.deepEqual(stops(), [[11 + SHORT_TAIL], []]);
  keys.pedal(false);
  assert.deepEqual(stops(), [[11 + SHORT_TAIL], [15 + SHORT_TAIL]]);
});

test("long: nothing stops a note", () => {
  const { keys, stops } = rig("long");
  keys.press("C4", "midi");
  keys.release("C4", "midi");
  keys.press("C4", "midi");
  keys.pedal(true);
  keys.release("C4", "midi");
  keys.pedal(false);
  assert.deepEqual(stops(), [[], []]);
});

test("the setting is read when the key is let go", () => {
  const { s, keys, stops } = rig("long");
  keys.press("C4", "midi");
  s.setting = "piano";
  keys.release("C4", "midi");
  assert.deepEqual(stops(), [[10]]);
});

test("one note on two inputs is two voices", () => {
  const { s, keys, stops } = rig();
  keys.press("C4", "midi");
  keys.press("C4", "keys");
  s.now = 12;
  keys.release("C4", "midi");
  assert.deepEqual(stops(), [[12], []]);
});

test("a press whose release was lost ends when the key is struck again", () => {
  const { s, keys, stops } = rig();
  keys.press("C4", "midi");
  s.now = 12;
  keys.press("C4", "midi");
  assert.deepEqual(stops(), [[12], []]);
});

test("an unplugged keyboard lets go of its own keys only", () => {
  const { s, keys, stops } = rig();
  keys.press("C4", "midi");
  keys.press("E4", "keys");
  s.now = 12;
  keys.releaseAll("midi");
  assert.deepEqual(stops(), [[12], []]);
});

test("a pad's note has a length, unless the setting is long", () => {
  const { s, keys } = rig();
  keys.ring("C4");
  s.setting = "long";
  keys.ring("C4");
  assert.deepEqual(s.log.map((r) => r.duration), [RING, undefined]);
});

test("while nothing can sound, or once all was silenced, a release does nothing", () => {
  const { s, keys, stops } = rig();
  s.ready = false;
  keys.press("C4", "midi");
  keys.release("C4", "midi");
  s.ready = true;
  keys.press("D4", "midi");
  keys.clear();
  keys.release("D4", "midi");
  assert.deepEqual(stops(), [[]]);
});
