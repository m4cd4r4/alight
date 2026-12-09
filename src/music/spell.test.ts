import { test } from "node:test";
import assert from "node:assert/strict";
import { spellChord } from "./spell.ts";

test("Bb major spells with flats, not A#", () => {
  const out = spellChord("Bb", ["A#3", "D4", "F4"]);
  assert.deepEqual(out.map((s) => s.note), ["B3", "D4", "F4"]);
  assert.deepEqual(out.map((s) => s.accidental), [-1, 0, 0]);
});

test("flat chords keep a flat letter and accidental", () => {
  const out = spellChord("Eb", ["D#4", "G4", "A#4"]);
  assert.deepEqual(out.map((s) => s.note), ["E4", "G4", "B4"]);
  assert.deepEqual(out.map((s) => s.accidental), [-1, 0, -1]);
});

test("sharp chords keep sharps", () => {
  const out = spellChord("C#m", ["C#4", "E4", "G#4"]);
  assert.deepEqual(out.map((s) => s.note), ["C4", "E4", "G4"]);
  assert.deepEqual(out.map((s) => s.accidental), [1, 0, 1]);
});

test("a slash bass is spelled against the chord root", () => {
  const out = spellChord("Bb/D", ["D3"]);
  assert.deepEqual(out, [{ note: "D3", accidental: 0 }]);
});

test("dim sevenths use the double-flat seventh", () => {
  const out = spellChord("Cdim7", ["C4", "D#4", "F#4", "A4"]);
  assert.deepEqual(out.map((s) => s.note), ["C4", "E4", "G4", "B4"]);
  assert.deepEqual(out.map((s) => s.accidental), [0, -1, -1, -2]);
});

test("Gb major reads Gb Bb Db", () => {
  const out = spellChord("Gb", ["F#4", "A#4", "C#5"]);
  assert.deepEqual(out.map((s) => s.note), ["G4", "B4", "D5"]);
  assert.deepEqual(out.map((s) => s.accidental), [-1, -1, -1]);
});

test("a note across the octave line keeps the right octave (Cb is B below)", () => {
  const out = spellChord("Gb", ["B3"]);
  assert.deepEqual(out, [{ note: "C4", accidental: -1 }]);
});

test("an unparseable chord falls back to the sharp names", () => {
  assert.deepEqual(spellChord("N.C.", ["C#4"]), [{ note: "C#4", accidental: 1 }]);
});

test("an E# root spells E#, not F (E#dim in C# minor)", () => {
  assert.deepEqual(spellChord("E#dim", ["F2", "G#2", "B2"]), [
    { note: "E2", accidental: 1 },
    { note: "G2", accidental: 1 },
    { note: "B2", accidental: 0 },
  ]);
});
