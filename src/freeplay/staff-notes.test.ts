import { test } from "node:test";
import assert from "node:assert/strict";
import { nameChord } from "../music/chord-name.ts";
import { HEAD_RX_G } from "../theory/kit/staff-model.ts";
import { freePlayStaffNotes, keyLabels, staffExtentG } from "./staff-notes.ts";

const G = 16;
const X = 100;
const staffFor = (notes: string[]) => freePlayStaffNotes(notes, nameChord(notes), G, X);

test("nothing held draws nothing", () => {
  assert.deepEqual(freePlayStaffNotes([], null, G, X), []);
});

test("C-E-G is three open heads on the treble clef, no signs, none nudged", () => {
  const notes = staffFor(["C4", "E4", "G4"]);
  assert.deepEqual(notes.map((n) => n.note), ["C4", "E4", "G4"]);
  assert.ok(notes.every((n) => n.clef === "treble" && n.hand === "right" && n.open === true && n.x === X));
  assert.ok(notes.every((n) => n.accidental === undefined && n.dx === undefined));
});

test("D#-G-A# named Eb is spelled with flats: E-flat, G, B-flat", () => {
  const notes = staffFor(["D#4", "G4", "A#4"]);
  assert.deepEqual(notes.map((n) => [n.note, n.accidental ?? 0]), [["E4", -1], ["G4", 0], ["B4", -1]]);
});

test("a chord with sharps keeps them: C#m is C# E G#", () => {
  const notes = staffFor(["C#4", "E4", "G#4"]);
  assert.deepEqual(notes.map((n) => [n.note, n.accidental ?? 0]), [["C4", 1], ["E4", 0], ["G4", 1]]);
});

test("with no chord name a black key follows the chord-pads table", () => {
  const lone = freePlayStaffNotes(["C#4"], nameChord(["C#4"]), G, X);
  assert.deepEqual(lone.map((n) => [n.note, n.accidental]), [["D4", -1]]);
  const fsharp = freePlayStaffNotes(["F#4"], null, G, X);
  assert.deepEqual(fsharp.map((n) => [n.note, n.accidental]), [["F4", 1]]);
});

test("C-D-E: the middle head is nudged aside so no two heads overlap", () => {
  const notes = staffFor(["C4", "D4", "E4"]);
  const dx = notes.map((n) => n.dx ?? 0);
  assert.equal(dx[0], 0);
  assert.ok(dx[1] > 0, "D4 sits a second above C4: nudged right");
  assert.equal(dx[2], 0, "E4 sits a second above a nudged head: back in line");
  // The nudge is one full head width (2 x the head radius), so open heads touch and do not overlap.
  assert.ok(Math.abs(dx[1] - 2 * HEAD_RX_G * G) < 1e-9);
});

test("a left-hand note goes on the bass clef: A2-C4-E4-G4 is one bass and three treble", () => {
  const notes = staffFor(["A2", "C4", "E4", "G4"]);
  const clefOf = Object.fromEntries(notes.map((n) => [n.key, n.clef]));
  assert.deepEqual(clefOf, { A2: "bass", C4: "treble", E4: "treble", G4: "treble" });
  assert.equal(notes.filter((n) => n.hand === "left").length, 1);
  assert.equal(notes.filter((n) => n.hand === "right").length, 3);
});

test("two close signs go in separate columns, far apart ones share", () => {
  const close = freePlayStaffNotes(["C#4", "D#4"], null, G, X);
  assert.equal(new Set(close.map((n) => n.accCol)).size, 2);
  const far = freePlayStaffNotes(["C#4", "C#5"], null, G, X);
  assert.equal(new Set(far.map((n) => n.accCol)).size, 1);
});

test("the extent is the span of the heads in g below the upper staff's top line", () => {
  const one = staffFor(["C4"]);
  assert.deepEqual(staffExtentG(one), { top: 5, bottom: 5 });
  const wide = staffFor(["C2", "C6"]);
  const { top, bottom } = staffExtentG(wide);
  assert.ok(top < 0 && bottom > 9, "C6 above the treble staff, C2 below the bass staff");
});

test("key labels follow the chord spelling: D#-G-A# named Eb reads E-flat, G, B-flat", () => {
  const notes = ["D#4", "G4", "A#4"];
  const labels = keyLabels(notes, notes, nameChord(notes));
  assert.deepEqual([...labels], [["D#4", "E♭"], ["G4", "G"], ["A#4", "B♭"]]);
});

test("key labels keep sharps for a sharp chord: C#m reads C-sharp, E, G-sharp", () => {
  const notes = ["C#4", "E4", "G#4"];
  const labels = keyLabels(notes, notes, nameChord(notes));
  assert.deepEqual([...labels], [["C#4", "C♯"], ["E4", "E"], ["G#4", "G♯"]]);
});

test("only the held keys get a label; one let go keeps the chord's spelling", () => {
  const shown = ["D#4", "G4", "A#4"];
  const labels = keyLabels(shown, ["A#4"], nameChord(shown));
  assert.deepEqual([...labels], [["A#4", "B♭"]]);
});

test("a lone black key with no chord uses the chord-pads table", () => {
  assert.equal(keyLabels(["C#4"], ["C#4"], null).get("C#4"), "D♭");
  assert.equal(keyLabels(["F#4"], ["F#4"], null).get("F#4"), "F♯");
});
