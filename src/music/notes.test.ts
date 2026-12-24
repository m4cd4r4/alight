import { test } from "node:test";
import assert from "node:assert/strict";
import { prettify, spokenNote } from "./notes.ts";

test("sharps become the sharp sign", () => {
  assert.equal(prettify("C#"), "C♯");
  assert.equal(prettify("F#m7"), "F♯m7");
});

test("a flat root before a quality letter turns into the flat sign: Ebm, Bbm, Abmaj7", () => {
  assert.equal(prettify("Ebm"), "E♭m");
  assert.equal(prettify("Bbm"), "B♭m");
  assert.equal(prettify("Abm7"), "A♭m7");
  assert.equal(prettify("Abmaj7"), "A♭maj7");
  assert.equal(prettify("Dbmin"), "D♭min");
  assert.equal(prettify("Gbdim"), "G♭dim");
  assert.equal(prettify("Bbaug"), "B♭aug");
  assert.equal(prettify("Ebsus4"), "E♭sus4");
  assert.equal(prettify("Bbadd9"), "B♭add9");
});

test("flats the old rule already caught still work", () => {
  assert.equal(prettify("Eb"), "E♭");
  assert.equal(prettify("Bb7"), "B♭7");
  assert.equal(prettify("Bb/D"), "B♭/D");
  assert.equal(prettify("C/Bb"), "C/B♭");
  assert.equal(prettify("Cm7b5"), "Cm7♭5");
  assert.equal(prettify("Ab"), "A♭");
});

test("a flat slash bass after a minor chord", () => {
  assert.equal(prettify("Ebm/Bb"), "E♭m/B♭");
});

test("a lowercase b inside a word is left alone", () => {
  assert.equal(prettify("C major, E in the bass"), "C major, E in the bass");
  assert.equal(prettify("Abide"), "Abide");
  assert.equal(prettify("Ebony"), "Ebony");
  assert.equal(prettify("Bbq"), "Bbq");
  assert.equal(prettify("Last played"), "Last played");
});

test("a flat name inside a plain line", () => {
  assert.equal(prettify("Eb minor"), "E♭ minor");
  assert.equal(prettify("E-flat and Bb: a fifth"), "E-flat and B♭: a fifth");
});

test("spokenNote says the name drawn on the key", () => {
  assert.equal(spokenNote("C4"), "C 4");
  assert.equal(spokenNote("C#4"), "C sharp 4");
  assert.equal(spokenNote("D#4", "E♭"), "E flat 4");
  assert.equal(spokenNote("G4", "G"), "G 4");
  assert.equal(spokenNote("A4", "B♭♭"), "B double flat 4");
});

test("spokenNote keeps the right octave across C", () => {
  assert.equal(spokenNote("B3", "C♭"), "C flat 4");
  assert.equal(spokenNote("C4", "B♯"), "B sharp 3");
});
