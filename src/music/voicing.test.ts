// Run with: npm test  (Node's built-in runner; Node strips the TS types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { Note } from "tonal";
import { simplifyToTriad, voiceSong } from "./voicing.ts";

test("simplifyToTriad reduces any chord to a beginner triad", () => {
  assert.equal(simplifyToTriad("Bm7b5/A"), "Bm", "half-diminished + slash -> minor triad");
  assert.equal(simplifyToTriad("Cmaj7"), "C", "major 7th -> major triad");
  assert.equal(simplifyToTriad("Cdim"), "Cm", "diminished -> minor triad");
  assert.equal(simplifyToTriad("Caug"), "C", "augmented -> major triad");
  assert.equal(simplifyToTriad("Csus4"), "C", "suspended -> major triad");
  assert.equal(simplifyToTriad("G/B"), "G", "slash dropped");
  assert.equal(simplifyToTriad("F#m7"), "F#m", "minor 7th -> minor triad");
});

test("beginner voicing always produces a 3-note root-position chord", () => {
  const steps = voiceSong(["Bm7b5/A", "Cmaj7", "G/B"], "beginner");
  assert.deepEqual(steps.map((s) => s.name), ["Bm", "C", "G"]);
  for (const step of steps) {
    assert.equal(step.right.length, 3, "right hand is a triad");
    assert.equal(step.inversion, null, "root position (no slash)");
    assert.equal(step.unparseable, false);
  }
});

test("right-hand triads: 1-2-5 when the wide gap is on top, else 1-3-5", () => {
  const steps = voiceSong(["C", "F", "C", "G", "C", "Am"], "simple");
  assert.deepEqual(
    steps.slice(0, 6).map((s) => [s.right.map((n) => n.note).join("-"), s.right.map((n) => n.finger).join("-")]),
    [["C4-E4-G4", "1-3-5"], ["C4-F4-A4", "1-3-5"], ["C4-E4-G4", "1-3-5"], ["B3-D4-G4", "1-2-5"], ["C4-E4-G4", "1-3-5"], ["C4-E4-A4", "1-2-5"]],
  );
});

test("simple and full voicings are unchanged by the beginner addition", () => {
  assert.equal(voiceSong(["Cmaj7"], "simple")[0].right.length, 3, "simple keeps 3 notes");
  assert.equal(voiceSong(["Cmaj7"], "full")[0].right.length, 4, "full keeps all notes");
  assert.equal(voiceSong(["G/B"], "simple")[0].name, "G/B", "simple preserves the written symbol");
});

// The right-hand keyboard draws F3 to B4 and nothing else, so a voiced note
// outside that window sounds but never lights. Every chord the analysis mapper
// or a pasted sheet can produce must land inside it, wherever it sits in a song.
test("every chord voices inside the right-hand window, first or later in a song", () => {
  const roots = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const qualities = [
    "", "m", "dim", "aug", "maj7", "m7", "7", "dim7", "m7b5", "mMaj7", "6", "m6", "9", "maj9", "m9", "11", "13",
    "sus2", "sus4", "add9", "madd9", "7sus4", "6/9", "m11", "7#9", "7b9", "maj13", "9sus4", "5",
  ];
  const F3 = 53;
  const B4 = 71;
  const problems: string[] = [];
  for (const voicing of ["beginner", "simple", "full"] as const) {
    for (const root of roots) {
      for (const quality of qualities) {
        const symbol = root + quality;
        for (const song of [[symbol], ["C", symbol], ["G", "Am", symbol]]) {
          const where = `${voicing} ${song.join(" ")}`;
          let step;
          try {
            step = voiceSong(song, voicing).at(-1)!;
          } catch (error) {
            problems.push(`${where}: threw ${(error as Error).message}`);
            continue;
          }
          if (step.unparseable) continue;
          const midis = step.right.map((n) => Note.midi(n.note)!);
          if (midis.length < 2) problems.push(`${where}: right hand has ${midis.length} notes`);
          if (midis.some((m) => m < F3 || m > B4)) problems.push(`${where}: ${step.right.map((n) => n.note).join(" ")} leaves F3-B4`);
          if (midis.some((m, i) => i > 0 && m <= midis[i - 1])) problems.push(`${where}: not ascending`);
        }
      }
    }
  }
  assert.deepEqual(problems.slice(0, 12), [], `${problems.length} voicings are wrong`);
});
