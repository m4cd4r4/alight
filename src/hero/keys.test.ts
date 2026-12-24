import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NARROW_RANGE,
  WIDE_RANGE,
  chooseHeroMode,
  glowAfterRelease,
  isTapFresh,
  posterFor,
  heroKeys,
  midiForCode,
  noteName,
  rangeFor,
  shouldHandleKey,
  shownKey,
  shownKeys,
  whiteCount,
} from "./keys.ts";

test("noteName spells sharps the engine's way", () => {
  assert.equal(noteName(60), "C4");
  assert.equal(noteName(61), "C#4");
  assert.equal(noteName(48), "C3");
  assert.equal(noteName(71), "B4");
});

test("two-octave board: 15 white keys, 10 black, C3 to C5", () => {
  const keys = heroKeys(WIDE_RANGE);
  assert.equal(keys.length, 25);
  assert.equal(keys.filter((k) => !k.black).length, 15);
  assert.equal(whiteCount(WIDE_RANGE), 15);
  assert.equal(keys[0].note, "C3");
  assert.equal(keys.at(-1)?.note, "C5");
});

test("key positions: white centres on half units, black keys on the boundary", () => {
  const keys = heroKeys(WIDE_RANGE);
  const at = (n: string) => keys.find((k) => k.note === n)!;
  assert.equal(at("C3").x, 0.5);
  assert.equal(at("C#3").x, 1);
  assert.equal(at("D3").x, 1.5);
  assert.equal(at("F#3").x, 4);
  assert.equal(at("C5").x, 14.5);
});

test("hands: left of the middle is teal, middle C and up is amber", () => {
  const keys = heroKeys(WIDE_RANGE);
  const hand = (n: string) => keys.find((k) => k.note === n)!.hand;
  assert.equal(hand("C3"), "left");
  assert.equal(hand("B3"), "left");
  assert.equal(hand("A#3"), "left");
  assert.equal(hand("C4"), "right");
  assert.equal(hand("C5"), "right");
  const narrow = heroKeys(NARROW_RANGE);
  // 8 whites, middle at 4: C D E F left, G A B C right; F#4 sits on x=4 -> right.
  assert.deepEqual(
    narrow.filter((k) => k.hand === "left").map((k) => k.note),
    ["C4", "C#4", "D4", "D#4", "E4", "F4"],
  );
});

test("a range must start and end on a white key", () => {
  assert.throws(() => heroKeys({ low: 49, high: 72 }));
  assert.throws(() => heroKeys({ low: 48, high: 70 }));
});

test("rangeFor: phone bands get one octave, wider bands two", () => {
  assert.deepEqual(rangeFor(390), NARROW_RANGE);
  assert.deepEqual(rangeFor(639), NARROW_RANGE);
  assert.deepEqual(rangeFor(640), WIDE_RANGE);
  assert.deepEqual(rangeFor(1180), WIDE_RANGE);
});

test("computer keys: tracker layout from the lowest visible C", () => {
  assert.equal(midiForCode("KeyZ", WIDE_RANGE), 48);
  assert.equal(midiForCode("KeyS", WIDE_RANGE), 49);
  assert.equal(midiForCode("KeyM", WIDE_RANGE), 59);
  assert.equal(midiForCode("KeyQ", WIDE_RANGE), 60);
  assert.equal(midiForCode("Comma", WIDE_RANGE), 60);
  assert.equal(midiForCode("Digit2", WIDE_RANGE), 61);
  assert.equal(midiForCode("KeyI", WIDE_RANGE), 72);
  // Past the top of the visible board: nothing.
  assert.equal(midiForCode("KeyO", WIDE_RANGE), null);
  assert.equal(midiForCode("KeyP", WIDE_RANGE), null);
  // Unmapped keys.
  assert.equal(midiForCode("Tab", WIDE_RANGE), null);
  assert.equal(midiForCode("Space", WIDE_RANGE), null);
  assert.equal(midiForCode("Enter", WIDE_RANGE), null);
});

test("computer keys on the one-octave board stop at C5", () => {
  assert.equal(midiForCode("KeyZ", NARROW_RANGE), 60);
  assert.equal(midiForCode("KeyM", NARROW_RANGE), 71);
  assert.equal(midiForCode("KeyQ", NARROW_RANGE), 72);
  assert.equal(midiForCode("KeyW", NARROW_RANGE), null);
  // From B3: Q stays on Middle C, and M reaches the B under it.
  assert.deepEqual(["KeyM", "KeyQ", "KeyN"].map((c) => midiForCode(c, { low: 59, high: 72 })), [59, 60, null]);
});

test("every mapped code lands on a distinct key per row", () => {
  const notes = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM"].map((c) => midiForCode(c, WIDE_RANGE));
  assert.deepEqual(notes, [48, 50, 52, 53, 55, 57, 59]);
});

test("shouldHandleKey leaves typing, shortcuts and repeats alone", () => {
  const base = { code: "KeyZ", repeat: false, altKey: false, ctrlKey: false, metaKey: false, targetIsField: false };
  assert.equal(shouldHandleKey(base), true);
  assert.equal(shouldHandleKey({ ...base, repeat: true }), false);
  assert.equal(shouldHandleKey({ ...base, ctrlKey: true }), false);
  assert.equal(shouldHandleKey({ ...base, metaKey: true }), false);
  assert.equal(shouldHandleKey({ ...base, altKey: true }), false);
  assert.equal(shouldHandleKey({ ...base, targetIsField: true }), false);
  assert.equal(shouldHandleKey({ ...base, code: "Tab" }), false);
  assert.equal(shouldHandleKey({ ...base, code: "Enter" }), false);
  assert.equal(shouldHandleKey({ ...base, code: "Space" }), false);
});

test("chooseHeroMode: no WebGL is static, reduced motion is a still scene", () => {
  assert.equal(chooseHeroMode({ webgl: false, reducedMotion: false }), "static");
  assert.equal(chooseHeroMode({ webgl: false, reducedMotion: true }), "static");
  assert.equal(chooseHeroMode({ webgl: true, reducedMotion: true }), "3d-still");
  assert.equal(chooseHeroMode({ webgl: true, reducedMotion: false }), "3d");
});

test("glow fades from 1 to 0 over the fade time", () => {
  assert.equal(glowAfterRelease(0), 1);
  assert.equal(glowAfterRelease(-5), 1);
  assert.equal(glowAfterRelease(900), 0);
  assert.equal(glowAfterRelease(2000), 0);
  const mid = glowAfterRelease(450);
  assert.ok(mid > 0 && mid < 0.5);
});

test("every key of an 88-key keyboard lights a key of its own name, on its own side of middle C", () => {
  for (let m = 21; m <= 108; m++) {
    const k = shownKey(m, WIDE_RANGE);
    assert.ok(k >= WIDE_RANGE.low && k <= WIDE_RANGE.high, `${noteName(m)} is on the board`);
    assert.equal(k % 12, m % 12, `${noteName(m)} keeps its name`);
    assert.equal(k >= 60, m >= 60, `${noteName(m)} keeps its side`);
  }
});

test("notes on the board light themselves; notes past an end use the octave there", () => {
  for (let m = 48; m <= 72; m++) assert.equal(shownKey(m, WIDE_RANGE), m);
  const at = (m: number) => noteName(shownKey(m, WIDE_RANGE));
  assert.equal(at(36), "C3"); // C2, the lowest key of a 61-key keyboard
  assert.equal(at(47), "B3"); // B2
  assert.equal(at(73), "C#4"); // C#5
  assert.equal(at(96), "C5"); // C7, the highest key of a 61-key keyboard
});

test("the one-octave phone board shows every note too", () => {
  for (let m = 21; m <= 108; m++) {
    const k = shownKey(m, NARROW_RANGE);
    assert.ok(k >= NARROW_RANGE.low && k <= NARROW_RANGE.high);
    assert.equal(k % 12, m % 12);
  }
});

test("two octaves of one note share a key, which stays lit until both are let go", () => {
  assert.deepEqual([...shownKeys([64, 76], WIDE_RANGE)], [64]);
  assert.deepEqual([...shownKeys([76], WIDE_RANGE)], [64]);
  assert.deepEqual([...shownKeys([], WIDE_RANGE)], []);
});

test("each range has its own still render", () => {
  assert.equal(posterFor(WIDE_RANGE), "hero/poster-wide.webp");
  assert.equal(posterFor(NARROW_RANGE), "hero/poster-narrow.webp");
  assert.equal(posterFor(WIDE_RANGE, true), "hero/poster-wide-tipped.webp");
  assert.equal(posterFor(NARROW_RANGE, true), "hero/poster-narrow-tipped.webp");
  assert.equal(posterFor(rangeFor(390)), "hero/poster-narrow.webp");
  assert.equal(posterFor(rangeFor(1392)), "hero/poster-wide.webp");
});

test("a tap on the still replays only while fresh", () => {
  assert.equal(isTapFresh(1000, 1000), true);
  assert.equal(isTapFresh(1000, 2999), true);
  assert.equal(isTapFresh(1000, 3000), false);
  assert.equal(isTapFresh(1000, 999), false, "a tap from the future (clock skew) is dropped");
});
