import { test } from "node:test";
import assert from "node:assert/strict";
import { Chord, Note } from "tonal";
import { nameChord } from "./chord-name.ts";
import { MAJOR_TONIC_NAME } from "./chord-pads.ts";
import { spellChord } from "./spell.ts";

// The expected spellings are written out here, not read from the code under test.
const MAJOR_ROOTS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MINOR_ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];

/** Sharp-spelled notes for a stack of semitones above a root, root at octave 3. */
const stack = (pc: number, semis: number[]) => semis.map((s) => Note.fromMidiSharps(48 + pc + s));

const FAMILIES: { suffix: string; semis: number[]; minor: boolean; words: string }[] = [
  { suffix: "", semis: [0, 4, 7], minor: false, words: "major" },
  { suffix: "m", semis: [0, 3, 7], minor: true, words: "minor" },
  { suffix: "dim", semis: [0, 3, 6], minor: true, words: "diminished" },
  { suffix: "aug", semis: [0, 4, 8], minor: false, words: "augmented" },
  { suffix: "7", semis: [0, 4, 7, 10], minor: false, words: "dominant 7" },
  { suffix: "maj7", semis: [0, 4, 7, 11], minor: false, words: "major 7" },
  { suffix: "m7", semis: [0, 3, 7, 10], minor: true, words: "minor 7" },
];

test("tonal's output form is what chord-name.ts reads (checked before anything relies on it)", () => {
  assert.ok(Chord.detect(["C", "E", "G"]).includes("CM"), "a major triad detects as CM");
  assert.ok(Chord.detect(["E", "G", "C"]).includes("CM/E"), "an inversion detects with a slash");
  const slash = Chord.get("C/E");
  assert.equal(slash.tonic, "C");
  assert.equal(slash.bass, "E");
  assert.equal(Chord.get("CM").bass, "");
  assert.equal(Chord.get("Am7").intervals.join(" "), "1P 3m 5P 7m");
  assert.equal(Chord.get("CMadd9").intervals.join(" "), "1P 3M 5P 9M");
});

test("the major roots are the chord-pads table", () => {
  assert.deepEqual([...MAJOR_TONIC_NAME], MAJOR_ROOTS);
});

test("every triad and seventh in all 12 keys is named, root position", () => {
  for (const { suffix, semis, minor, words } of FAMILIES) {
    for (let pc = 0; pc < 12; pc++) {
      const root = (minor ? MINOR_ROOTS : MAJOR_ROOTS)[pc];
      const got = nameChord(stack(pc, semis));
      assert.ok(got && got.kind === "chord", `${root}${suffix} is a chord`);
      assert.equal(got.symbol, `${root}${suffix}`);
      assert.equal(got.root, root);
      assert.equal(got.name, `${root} ${words}`);
      assert.equal(got.bass, undefined);
    }
  }
});

test("the five black-key roots, major and minor", () => {
  const major = { 1: "Db", 3: "Eb", 6: "F#", 8: "Ab", 10: "Bb" };
  const minor = { 1: "C#m", 3: "Ebm", 6: "F#m", 8: "G#m", 10: "Bbm" };
  for (const pc of [1, 3, 6, 8, 10] as const) {
    const maj = nameChord(stack(pc, [0, 4, 7]));
    const min = nameChord(stack(pc, [0, 3, 7]));
    assert.equal(maj?.kind === "chord" && maj.symbol, major[pc]);
    assert.equal(min?.kind === "chord" && min.symbol, minor[pc]);
  }
});

test("inversions give a slash chord and say which note is in the bass", () => {
  const first = nameChord(["E3", "G3", "C4"]);
  assert.deepEqual(first, { kind: "chord", symbol: "C/E", name: "C major, E in the bass", root: "C", bass: "E" });
  const second = nameChord(["G3", "C4", "E4"]);
  assert.ok(second && second.kind === "chord");
  assert.equal(second.symbol, "C/G");
  const minor = nameChord(["C4", "E4", "A4"]);
  assert.ok(minor && minor.kind === "chord");
  assert.equal(minor.symbol, "Am/C");
  const seventh = nameChord(["E3", "G3", "A#3", "C4"]);
  assert.ok(seventh && seventh.kind === "chord");
  assert.equal(seventh.symbol, "C7/E");
});

test("a note played in any order and doubled in other octaves names the same chord", () => {
  for (const notes of [["C2", "C3", "E4", "G4"], ["G4", "E4", "C3", "C2"], ["E4", "C4", "G4", "C5", "G3"]]) {
    const got = nameChord(notes);
    assert.ok(got && got.kind === "chord", notes.join(" "));
    assert.equal(got.symbol, notes.includes("G3") ? "C/G" : "C");
  }
});

test("the lowest note decides the bass: C-E-G-A is C6, A-C-E-G is Am7", () => {
  const six = nameChord(["C4", "E4", "G4", "A4"]);
  assert.ok(six && six.kind === "chord");
  assert.equal(six.symbol, "C6");
  const am7 = nameChord(["A2", "C4", "E4", "G4"]);
  assert.ok(am7 && am7.kind === "chord");
  assert.equal(am7.symbol, "Am7");
  assert.equal(am7.name, "A minor 7");
});

test("the Free play check sets: A2-C4-E4-G4 is Am7, D#4-G4-A#4 is Eb", () => {
  assert.equal((nameChord(["A2", "C4", "E4", "G4"]) as { symbol: string }).symbol, "Am7");
  const eb = nameChord(["D#4", "G4", "A#4"]);
  assert.ok(eb && eb.kind === "chord");
  assert.equal(eb.symbol, "Eb");
  assert.equal(eb.name, "Eb major");
  // The symbol is the app's own form: spellChord reads it, so the staff gets flats.
  const spelled = spellChord(eb.symbol, ["D#4", "G4", "A#4"]);
  assert.deepEqual(spelled.map((n) => n.note), ["E4", "G4", "B4"]);
  assert.deepEqual(spelled.map((n) => n.accidental), [-1, 0, -1]);
});

test("no-bass mode names the chord without a bass: C-E-G-A is Am7, not C6", () => {
  const am7 = nameChord(["C4", "E4", "G4", "A4"], { bass: "none" });
  assert.ok(am7 && am7.kind === "chord");
  assert.equal(am7.symbol, "Am7");
  assert.equal(am7.bass, undefined);
});

test("no-bass mode gives no slash chord for an inversion", () => {
  const got = nameChord(["E4", "G4", "C5"], { bass: "none" });
  assert.deepEqual(got, { kind: "chord", symbol: "C", name: "C major", root: "C" });
});

test("no-bass mode also works with bare pitch classes (the mic)", () => {
  const got = nameChord(["A", "C", "E"], { bass: "none" });
  assert.ok(got && got.kind === "chord");
  assert.equal(got.symbol, "Am");
});

test("nothing held gives null", () => {
  assert.equal(nameChord([]), null);
  assert.equal(nameChord([], { bass: "none" }), null);
});

test("one note, in any octave and doubled, is a note", () => {
  assert.deepEqual(nameChord(["C4"]), { kind: "note", note: "C" });
  assert.deepEqual(nameChord(["C#4", "C#5"]), { kind: "note", note: "Db" });
});

test("two notes are an interval, counted up from the lower note", () => {
  assert.deepEqual(nameChord(["C4", "G4"]), { kind: "interval", notes: ["C", "G"], name: "C and G: a fifth" });
  assert.deepEqual(nameChord(["G3", "C4"]), { kind: "interval", notes: ["G", "C"], name: "G and C: a fourth" });
  assert.equal((nameChord(["E4", "G4"]) as { name: string }).name, "E and G: a minor third");
  assert.equal((nameChord(["C4", "E4"]) as { name: string }).name, "C and E: a major third");
});

test("a cluster with no chord name lists its notes, lowest first", () => {
  assert.deepEqual(nameChord(["E4", "C4", "D4"]), { kind: "notes", notes: ["C", "D", "E"] });
  assert.deepEqual(nameChord(["C4", "C#4", "D4"]), { kind: "notes", notes: ["C", "Db", "D"] });
});

test("add 9 and ninth chords are named; odd stacks are not forced into a name", () => {
  assert.equal((nameChord(["C4", "E4", "G4", "D5"]) as { symbol: string }).symbol, "Cadd9");
  assert.equal((nameChord(["C4", "E4", "G4", "A#4", "D5"]) as { symbol: string }).symbol, "C9");
  assert.equal(nameChord(["C4", "E4", "F4", "G4"])?.kind, "notes");
});
