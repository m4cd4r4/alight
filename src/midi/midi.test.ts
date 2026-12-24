import assert from "node:assert/strict";
import { test } from "node:test";
import { Note } from "tonal";
import { decodeMidi, decodePedal } from "./decode.ts";
import { scoreChord } from "./score.ts";

// ---- decoder --------------------------------------------------------------

test("decodeMidi reads a note-on (status 0x90, velocity > 0)", () => {
  // 0x90 = note-on ch.1, note 60 = middle C, velocity 100.
  assert.deepEqual(decodeMidi([0x90, 60, 100]), { type: "on", note: "C4", midi: 60, velocity: 100 });
});

test("decodeMidi reads a real note-off (status 0x80)", () => {
  assert.deepEqual(decodeMidi([0x80, 60, 0]), { type: "off", note: "C4", midi: 60, velocity: 0 });
});

test("decodeMidi treats running-status note-on velocity 0 as a note-off", () => {
  // Many controllers send 0x90 vel 0 instead of 0x80; without this, held notes never release.
  const ev = decodeMidi([0x90, 64, 0]);
  assert.equal(ev?.type, "off");
  assert.equal(ev?.note, "E4");
});

test("decodeMidi accepts any channel (low nibble of the status byte)", () => {
  // 0x95 = note-on on channel 6.
  assert.equal(decodeMidi([0x95, 60, 80])?.type, "on");
});

test("decodePedal reads the sustain pedal on any channel, and nothing else", () => {
  assert.equal(decodePedal([0xb0, 64, 127]), true);
  assert.equal(decodePedal([0xb5, 64, 64]), true);
  assert.equal(decodePedal([0xb0, 64, 63]), false);
  assert.equal(decodePedal([0xb0, 64, 0]), false);
  assert.equal(decodePedal([0xb0, 1, 127]), null); // the modulation wheel
  assert.equal(decodePedal([0x90, 64, 100]), null); // the note E4
  assert.equal(decodePedal([0xb0, 64]), null);
});

test("decodeMidi ignores non-note messages and short payloads", () => {
  assert.equal(decodeMidi([0xb0, 64, 127]), null); // CC (sustain pedal)
  assert.equal(decodeMidi([0xe0, 0, 64]), null); // pitch-bend
  assert.equal(decodeMidi([0xf8]), null); // clock, too short
  assert.equal(decodeMidi([0x90, 60]), null); // truncated
});

test("decodeMidi spells notes exactly like Note.fromMidiSharps (no enharmonic drift)", () => {
  // The lit-key map keys are built from Note.fromMidiSharps; the decoder must match.
  for (const midi of [21, 60, 61, 70, 108]) {
    assert.equal(decodeMidi([0x90, midi, 64])?.note, Note.fromMidiSharps(midi));
  }
});

// ---- scorer ---------------------------------------------------------------

const set = (...notes: string[]) => new Set(notes);

test("scoreChord: exact match is complete with no missing or extra", () => {
  const s = scoreChord(set("C4", "E4", "G4"), set("C4", "E4", "G4"));
  assert.deepEqual(s.correct.sort(), ["C4", "E4", "G4"]);
  assert.deepEqual(s.missing, []);
  assert.deepEqual(s.extra, []);
  assert.equal(s.complete, true);
});

test("scoreChord: an absent target note lands in missing, not complete", () => {
  const s = scoreChord(set("C4", "E4", "G4"), set("C4", "E4"));
  assert.deepEqual(s.missing, ["G4"]);
  assert.equal(s.complete, false);
});

test("scoreChord: a non-target held note is extra; strict vs lenient complete", () => {
  const strict = scoreChord(set("C4", "E4", "G4"), set("C4", "E4", "G4", "A4"));
  assert.deepEqual(strict.extra, ["A4"]);
  assert.equal(strict.complete, false);

  const lenient = scoreChord(set("C4", "E4", "G4"), set("C4", "E4", "G4", "A4"), { lenient: true });
  assert.deepEqual(lenient.extra, ["A4"]);
  assert.equal(lenient.complete, true); // all target held, extra forgiven
});

test("scoreChord: pitch-class mode satisfies a C4 target with a held C5", () => {
  const exact = scoreChord(set("C4"), set("C5"));
  assert.equal(exact.complete, false);

  const pc = scoreChord(set("C4"), set("C5"), { pitchClass: true });
  assert.deepEqual(pc.correct, ["C4"]);
  assert.deepEqual(pc.extra, []);
  assert.equal(pc.complete, true);
});

test("scoreChord: enharmonic safety - target and held both via fromMidiSharps match", () => {
  // C#4 major: 61, 65, 68 -> spelled identically on both sides, so they score complete.
  const target = set(...[61, 65, 68].map((m) => Note.fromMidiSharps(m)));
  const held = set(...[61, 65, 68].map((m) => Note.fromMidiSharps(m)));
  assert.equal(scoreChord(target, held).complete, true);
});
