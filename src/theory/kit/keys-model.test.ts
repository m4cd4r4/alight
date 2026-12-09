import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blackGroups,
  edgesOf,
  flatOf,
  handOf,
  isNarrowColumn,
  kitKeys,
  legibleSize,
  letterOf,
  midiOf,
  midisIn,
  rangeOf,
  spokenKey,
  widthOf,
} from "./keys-model.ts";

test("midiOf reads scientific pitch", () => {
  assert.equal(midiOf("C4"), 60);
  assert.equal(midiOf("C#4"), 61);
  assert.equal(midiOf("D♭4"), 61);
  assert.equal(midiOf("G3"), 55);
  assert.throws(() => midiOf("H4"));
});

test("a key's hand is set by its pitch", () => {
  assert.equal(handOf(59), "left");
  assert.equal(handOf(60), "right");
  const keys = kitKeys(rangeOf("C3", "C5"));
  assert.equal(keys.find((k) => k.note === "B3")?.hand, "left");
  assert.equal(keys.find((k) => k.note === "C4")?.hand, "right");
});

test("the narrow range keeps Middle C and above amber", () => {
  assert.ok(kitKeys(rangeOf("C4", "C5")).every((k) => k.hand === "right"));
});

test("picture width is 40 per white key", () => {
  assert.equal(widthOf(rangeOf("C3", "C5")), 600);
  assert.equal(widthOf(rangeOf("C4", "C5")), 320);
  assert.equal(widthOf(rangeOf("C4", "E5")), 400);
});

test("black keys sit on the boundary of their white neighbours", () => {
  const keys = kitKeys(rangeOf("C4", "C5"));
  const cs = keys.find((k) => k.note === "C#4");
  assert.equal(cs?.cx, 40);
  assert.deepEqual(edgesOf(cs!), [28, 52]);
  const c4 = keys.find((k) => k.note === "C4");
  assert.equal(c4?.cx, 20);
});

test("black keys group in twos and threes", () => {
  const groups = blackGroups(rangeOf("C3", "C5"));
  assert.deepEqual(
    groups.map((g) => g.length),
    [2, 3, 2, 3],
  );
  assert.deepEqual(blackGroups(rangeOf("C4", "C5")).map((g) => g.length), [2, 3]);
});

test("names", () => {
  assert.equal(letterOf(61), "C♯");
  assert.equal(flatOf(61), "D♭");
  assert.equal(letterOf(60), "C");
  assert.equal(spokenKey(60), "C 4");
  assert.equal(spokenKey(61), "C sharp 4");
});

test("midisIn", () => {
  assert.equal(midisIn(rangeOf("C4", "C5")).length, 13);
  assert.equal(midisIn(rangeOf("C4", "C5"), true).length, 8);
});

test("narrow below 640 of column width", () => {
  assert.equal(isNarrowColumn(639), true);
  assert.equal(isNarrowColumn(640), false);
  assert.equal(isNarrowColumn(0), false);
});

test("legibleSize: counter-scales text so it renders at the size asked", () => {
  // C3 to C5 is 600 wide; a 330 column shows it at 0.55.
  const s = 330 / 600;
  assert.ok(legibleSize(15, 12, s) * s >= 12 - 1e-9, "names at least 12px");
  assert.ok(legibleSize(12, 9, s, 18) * s >= 9 - 1e-9, "chip radius at least 9px");
  assert.ok(legibleSize(14, 12, s) * s >= 12 - 1e-9, "chip numbers at least 12px");
  assert.ok(legibleSize(14, 13, s) * s >= 13 - 1e-9, "band text at least 13px");
  // At full size nothing changes.
  assert.equal(legibleSize(15, 12, 1), 15);
  assert.equal(legibleSize(14, 13, 1), 14);
  // A chip's radius stays inside its 37-wide key.
  assert.ok(legibleSize(12, 9, s, 18) * 2 <= 37);
  // The cap holds on a very small screen.
  assert.equal(legibleSize(12, 9, 0.2, 18), 18);
});
