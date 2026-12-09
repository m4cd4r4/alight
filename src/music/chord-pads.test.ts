import assert from "node:assert/strict";
import test from "node:test";
import { detectMajorKey, diatonicPads, parseChordRoot } from "./chord-pads.ts";

test("parseChordRoot reads root pitch class and minor quality", () => {
  assert.deepEqual(parseChordRoot("C"), { pc: 0, isMinor: false });
  assert.deepEqual(parseChordRoot("Am"), { pc: 9, isMinor: true });
  assert.deepEqual(parseChordRoot("G7"), { pc: 7, isMinor: false });
  assert.deepEqual(parseChordRoot("Am7"), { pc: 9, isMinor: true });
  assert.deepEqual(parseChordRoot("Cmaj7"), { pc: 0, isMinor: false }); // maj is not minor
  assert.deepEqual(parseChordRoot("CM7"), { pc: 0, isMinor: false }); // uppercase M = major7 shorthand, not minor
  assert.deepEqual(parseChordRoot("F#m"), { pc: 6, isMinor: true });
  assert.deepEqual(parseChordRoot("Bb"), { pc: 10, isMinor: false });
  assert.deepEqual(parseChordRoot("G/B"), { pc: 7, isMinor: false }); // slash: root before slash
});

test("parseChordRoot returns null for non-chords", () => {
  assert.equal(parseChordRoot("N.C."), null);
  assert.equal(parseChordRoot(""), null);
  assert.equal(parseChordRoot("  "), null);
});

test("detectMajorKey finds the key a I-IV-V-vi progression lives in", () => {
  // C major: C F G Am all diatonic to C, nothing else fits better.
  assert.equal(detectMajorKey(["C", "F", "G", "Am"]), 0);
  // G major: G C D Em -> tonic G (pc 7).
  assert.equal(detectMajorKey(["G", "C", "D", "Em"]), 7);
});

test("detectMajorKey resolves ties toward the closing chord (home)", () => {
  // C and Am share the same diatonic set (relative major/minor). Ending on C
  // should pick C major (pc 0), not A (its minor).
  assert.equal(detectMajorKey(["Am", "F", "G", "C"]), 0);
});

test("detectMajorKey defaults to C when nothing parses", () => {
  assert.equal(detectMajorKey(["N.C.", "?"]), 0);
});

test("diatonicPads returns the six diatonic triads of C major", () => {
  assert.deepEqual(
    diatonicPads(["C", "F", "G", "Am"]),
    [
      { degree: "I", symbol: "C" },
      { degree: "ii", symbol: "Dm" },
      { degree: "iii", symbol: "Em" },
      { degree: "IV", symbol: "F" },
      { degree: "V", symbol: "G" },
      { degree: "vi", symbol: "Am" },
    ],
  );
});

test("diatonicPads spells sharp keys correctly (G major has F#m)", () => {
  const pads = diatonicPads(["G", "C", "D", "Em"]);
  assert.deepEqual(pads.map((p) => p.symbol), ["G", "Am", "Bm", "C", "D", "Em"]);
});

test("diatonicPads spells flat keys correctly (F major has Bb)", () => {
  const pads = diatonicPads(["F", "Bb", "C", "Dm"]);
  assert.deepEqual(pads.map((p) => p.symbol), ["F", "Gm", "Am", "Bb", "C", "Dm"]);
});

test("diatonicPads always returns six pads with the fixed roman degrees", () => {
  const pads = diatonicPads(["D", "A", "Bm", "G"]);
  assert.deepEqual(pads.map((p) => p.degree), ["I", "ii", "iii", "IV", "V", "vi"]);
});
