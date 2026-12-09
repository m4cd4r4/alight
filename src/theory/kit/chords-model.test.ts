import { test } from "node:test";
import assert from "node:assert/strict";
import { noteName } from "../../hero/keys.ts";
import {
  AM,
  BROKEN_ORDER,
  C,
  CFG,
  CM,
  DM,
  EM,
  F,
  G,
  ORDERS,
  SIX,
  SONG_BARS,
  TWO_HANDS_CHIPS,
  TWO_HANDS_MIDIS,
  skippedKeys,
} from "./chords-model.ts";
import { midiOf } from "./keys-model.ts";

const names = (midis: readonly number[]) => midis.map(noteName);

test("each pad plays the keys of PAGES.md", () => {
  assert.deepEqual(names(C.midis), ["C4", "E4", "G4"]);
  assert.deepEqual(names(F.midis), ["F4", "A4", "C5"]);
  assert.deepEqual(names(G.midis), ["G4", "B4", "D5"]);
  assert.deepEqual(names(DM.midis), ["D4", "F4", "A4"]);
  assert.deepEqual(names(EM.midis), ["E4", "G4", "B4"]);
  assert.deepEqual(names(AM.midis), ["A4", "C5", "E5"]);
  assert.deepEqual(names(CM.midis), ["C4", "D#4", "G4"]);
});

test("the white-keys pads are in Play's order and the build pads are C, F, G", () => {
  assert.deepEqual(SIX.map((c) => c.symbol), ["C", "Dm", "Em", "F", "G", "Am"]);
  assert.deepEqual(CFG.map((c) => c.symbol), ["C", "F", "G"]);
});

test("play one, skip one: two white keys are skipped, one between each pair of notes", () => {
  assert.deepEqual(names(skippedKeys(C.midis)), ["D4", "F4"]);
  assert.deepEqual(names(skippedKeys(F.midis)), ["G4", "B4"]);
  assert.deepEqual(names(skippedKeys(G.midis)), ["A4", "C5"]);
  for (const c of SIX) assert.equal(skippedKeys(c.midis).length, 2, c.symbol);
});

test("every chord on the white keys is a stack of two skips", () => {
  const whites = [0, 2, 4, 5, 7, 9, 11];
  const step = (m: number) => whites.indexOf(((m % 12) + 12) % 12) + 7 * Math.floor(m / 12);
  for (const c of SIX) assert.deepEqual([step(c.midis[1]) - step(c.midis[0]), step(c.midis[2]) - step(c.midis[1])], [2, 2], c.symbol);
});

test("major is 4 keys up then 3, minor is 3 then 4", () => {
  const gaps = (c: { midis: readonly number[] }) => [c.midis[1] - c.midis[0], c.midis[2] - c.midis[1]];
  assert.deepEqual(gaps(C), [4, 3]);
  assert.deepEqual(gaps(F), [4, 3]);
  assert.deepEqual(gaps(G), [4, 3]);
  assert.deepEqual(gaps(CM), [3, 4]);
  assert.deepEqual(gaps(DM), [3, 4]);
  assert.deepEqual(gaps(EM), [3, 4]);
  assert.deepEqual(gaps(AM), [3, 4]);
});

test("C minor spells its middle note E flat", () => {
  assert.equal(CM.names[midiOf("D#4")], "E♭");
  assert.equal(CM.names[midiOf("C4")], "C");
  assert.equal(CM.names[midiOf("G4")], "G");
  assert.equal(CM.spoken, "C minor");
});

test("a screen reader hears minor chords spelled out", () => {
  assert.deepEqual(SIX.map((c) => c.spoken), ["C", "D minor", "E minor", "F", "G", "A minor"]);
});

test("same notes, new order", () => {
  assert.deepEqual(ORDERS.map((o) => o.label), ["C E G", "E G C", "G C E"]);
  assert.deepEqual(ORDERS.map((o) => names(o.midis).join(" ")), ["C4 E4 G4", "E4 G4 C5", "G4 C5 E5"]);
  // Each order is the same three letters.
  for (const o of ORDERS) assert.deepEqual([...new Set(o.midis.map((m) => m % 12))].sort((a, b) => a - b), [0, 4, 7]);
});

test("chords with two hands: a low C and C E G, with fingers 5, 1, 3, 5", () => {
  assert.deepEqual(names(TWO_HANDS_MIDIS), ["C3", "C4", "E4", "G4"]);
  assert.deepEqual(TWO_HANDS_MIDIS.map((m) => TWO_HANDS_CHIPS[m]), [5, 1, 3, 5]);
});

test("a broken chord goes C, E, G, E", () => {
  assert.deepEqual(names(BROKEN_ORDER), ["C4", "E4", "G4", "E4"]);
});

test("Three chords, one song: C F G over four bars, each chord over a word", () => {
  assert.equal(SONG_BARS.length, 4);
  assert.deepEqual(SONG_BARS.map((bar) => bar.map((w) => w.chord)), [["C"], ["F", "C"], ["F", "C"], ["G", "C"]]);
  assert.deepEqual(SONG_BARS.map((bar) => bar.map((w) => w.text).join(" ")), ["Twinkle, twinkle", "little star", "How I wonder", "what you are"]);
});
