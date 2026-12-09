import test from "node:test";
import assert from "node:assert/strict";
import { expandVerses, partAt, partIndexAt, partLabel } from "./form.ts";

const verse1 = [
  { text: "line a1", at: 0 },
  { text: "line a2", at: 2 },
];

test("expandVerses repeats the pass once per verse", () => {
  const f = expandVerses(["C", "G", "F"], 3);
  assert.deepEqual(f.chords, ["C", "G", "F", "C", "G", "F", "C", "G", "F"]);
  assert.equal(f.parts.length, 3);
  assert.deepEqual(f.parts[1], { name: "Verse", start: 3, length: 3, n: 2, of: 3 });
  assert.equal(f.lyricLines, undefined);
});

test("each verse's words reuse verse 1's line positions", () => {
  const f = expandVerses(["C", "G", "F"], 2, verse1, [["line a1", "line a2"], ["line b1", "line b2"]]);
  assert.deepEqual(f.lyricLines, [
    { text: "line a1", at: 0 },
    { text: "line a2", at: 2 },
    { text: "line b1", at: 3 },
    { text: "line b2", at: 5 },
  ]);
});

test("a verse without matching words plays without words", () => {
  const f = expandVerses(["C", "G", "F"], 3, verse1, [["x", "y"], ["only one line"]]);
  assert.deepEqual(f.lyricLines?.map((l) => l.text), ["line a1", "line a2"]);
  assert.equal(f.chords.length, 9);
});

test("verses below one clamp to one", () => {
  assert.equal(expandVerses(["C"], 0).parts.length, 1);
});

test("partAt finds the verse of a step; a single part has no label", () => {
  const f = expandVerses(["C", "G"], 4);
  assert.equal(partAt(f.parts, 5)?.n, 3);
  assert.equal(partIndexAt(f.parts, 7), 3);
  assert.equal(partLabel(partAt(f.parts, 5)!), "Verse 3 of 4");
  assert.equal(partAt(expandVerses(["C", "G"], 1).parts, 1), null);
  assert.equal(partAt(undefined, 0), null);
});

test("named sections count separately: a refrain between verses", () => {
  const names = ["Chorus", "Verse", "Chorus", "Verse", "Chorus"];
  const f = expandVerses(["C", "G"], 5, undefined, undefined, 1, names);
  assert.deepEqual(f.parts.map((p) => partLabel(p)), ["Chorus 1 of 3", "Verse 1 of 2", "Chorus 2 of 3", "Verse 2 of 2", "Chorus 3 of 3"]);
  assert.equal(partLabel(partAt(f.parts, 3)!), "Verse 1 of 2");
});

test("a verse that spans several passes is one part", () => {
  const f = expandVerses(["C", "G"], 6, undefined, undefined, 2);
  assert.equal(f.chords.length, 12);
  assert.deepEqual(f.parts.map((p) => [p.start, p.length, p.n, p.of]), [[0, 4, 1, 3], [4, 4, 2, 3], [8, 4, 3, 3]]);
  assert.equal(partLabel(partAt(f.parts, 5)!), "Verse 2 of 3");
});
