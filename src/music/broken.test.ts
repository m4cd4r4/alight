import test from "node:test";
import assert from "node:assert/strict";
import { brokenFigure, chordOfStep, stepOfChord, stepsPerChord } from "./broken.ts";
import { voiceFigure } from "./figure.ts";
import { voiceSong } from "./voicing.ts";
import type { VoicedStep, Voicing } from "./types.ts";
import { KEY_RANGES } from "./hand-ranges.ts";
import { Note } from "tonal";
import { RESUME_WINDOW_MS, recordLoad, requestResume, savePosition, takeResume, type KV } from "../v2/recent.ts";

const blockNotes = (s: VoicedStep) => new Set([...s.left, ...s.right].map((n) => n.note));
const struck = (ev: { struck: { note: string }[] }) => ev.struck.map((n) => n.note);

/** The events of chord `c` in a figure made for `per` beats a bar. */
const bar = <T,>(events: T[], c: number, per: number): T[] => events.slice(c * per, (c + 1) * per);

const CHORDS = ["C", "Am", "G/B", "Csus4", "F", "G7", "Bb", "Edim", "D"];
const VOICINGS: Voicing[] = ["beginner", "simple", "full"];

test("3/4: bass on beat 1, then two chord notes lower-then-higher, bass held", () => {
  const steps = voiceSong(["Am"], "beginner");
  const fig = brokenFigure(steps, 3);
  assert.equal(fig.length, 3);
  assert.deepEqual(fig.map(struck), [["A2"], ["C4"], ["E4"]]);
  assert.deepEqual(fig[0].struck.map((n) => [n.hand, n.finger]), [["left", 5]]);
  assert.deepEqual(fig[1].struck.map((n) => [n.hand, n.finger]), [["right", 3]]);
  assert.deepEqual(fig[2].struck.map((n) => [n.hand, n.finger]), [["right", 5]]);
  assert.equal(fig[0].held, undefined);
  assert.deepEqual(fig[1].held?.map((n) => n.note), ["A2"]);
  assert.deepEqual(fig[2].held?.map((n) => n.note), ["A2"]);
  assert.ok(fig.every((e) => e.beats === 1 && e.label === "Am"));
});

test("4/4: rolling bass - fifth - third - fifth, with the voiced fingers", () => {
  const steps = voiceSong(["C"], "beginner");
  const fig = brokenFigure(steps, 4);
  assert.deepEqual(fig.map(struck), [["C3"], ["G4"], ["E4"], ["G4"]]);
  assert.deepEqual(
    fig.map((e) => e.struck.map((n) => n.finger)),
    [[5], [5], [3], [5]],
  );
  assert.ok(fig.slice(1).every((e) => e.held?.length === 1 && e.held[0].note === "C3"));
});

test("a slash chord keeps its bass and finds the third in the right hand", () => {
  const steps = voiceSong(["G/B"], "simple"); // the beginner voicing drops a slash bass
  const [b, ...rest] = brokenFigure(steps, 4);
  assert.deepEqual(struck(b), ["B2"]);
  const rh = steps[0].right.map((n) => n.note);
  // third of G is B, fifth is D: both are in the right-hand voicing
  assert.ok(rest.every((e) => e.struck.every((n) => rh.includes(n.note))));
  assert.deepEqual(rest.map((e) => e.struck[0].note.replace(/\d/g, "")), ["D", "B", "D"]);
});

test("a sus chord has no third: it falls back to the right-hand notes in order", () => {
  const steps = voiceSong(["Csus4"], "simple");
  const rh = steps[0].right.map((n) => n.note);
  assert.equal(rh.length, 3);
  const fig = brokenFigure(steps, 4);
  assert.deepEqual(fig.slice(1).map(struck), rh.map((n) => [n]));
  // in 3/4 the two notes skip the bass's pitch class, still lowest first
  const waltz = brokenFigure(steps, 3);
  assert.deepEqual(waltz.slice(1).map(struck), [[rh[1]], [rh[2]]]);
});

test("a chord that did not parse still gets its events, with nothing struck", () => {
  const steps = voiceSong(["C", "not-a-chord", "G"], "beginner");
  assert.equal(steps[1].unparseable, true);
  for (const per of [3, 4]) {
    const fig = brokenFigure(steps, per);
    assert.equal(fig.length, 3 * per);
    const mid = bar(fig, 1, per);
    assert.ok(mid.every((e) => e.struck.length === 0 && e.beats === 1 && e.label === "not-a-chord"));
    assert.ok(mid.every((e) => !e.held));
    assert.ok(bar(fig, 2, per)[0].struck.length === 1);
  }
});

test("every struck and held note is in the block voicing, for every voicing and metre", () => {
  for (const voicing of VOICINGS) {
    const steps = voiceSong(CHORDS, voicing);
    for (const per of [1, 2, 3, 4, 5, 6]) {
      const fig = brokenFigure(steps, per);
      steps.forEach((s, c) => {
        const pool = blockNotes(s);
        for (const ev of bar(fig, c, per)) {
          for (const n of [...ev.struck, ...(ev.held ?? [])]) {
            assert.ok(pool.has(n.note), `${voicing} ${s.name} ${per}/4: ${n.note} is not in the block voicing`);
          }
        }
      });
    }
  }
});

test("fingers and hands match the block voicing", () => {
  const steps = voiceSong(CHORDS, "full");
  const fig = brokenFigure(steps, 4);
  steps.forEach((s, c) => {
    const all = [
      ...s.left.map((n) => ({ ...n, hand: "left" })),
      ...s.right.map((n) => ({ ...n, hand: "right" })),
    ];
    for (const ev of bar(fig, c, 4)) {
      for (const n of ev.struck) {
        assert.ok(all.some((a) => a.note === n.note && a.finger === n.finger && a.hand === n.hand), `${s.name} ${n.note}`);
      }
    }
  });
});

test("per chord: beatsPerBar events of one beat each, the bass struck first and held after", () => {
  for (const voicing of VOICINGS) {
    const steps = voiceSong(CHORDS, voicing);
    for (const per of [2, 3, 4, 6]) {
      const fig = brokenFigure(steps, per);
      assert.equal(fig.length, steps.length * per);
      steps.forEach((s, c) => {
        const events = bar(fig, c, per);
        assert.equal(events.length, per);
        assert.equal(events.reduce((sum, e) => sum + e.beats, 0), per);
        assert.ok(events.every((e) => e.label === s.name));
        const bass = events[0].struck;
        assert.equal(bass.length, 1);
        assert.equal(bass[0].note, s.left[0].note, "beat 1 is the block voicing's left-hand bass");
        assert.ok(events.slice(1).every((e) => e.held?.length === 1 && e.held[0].note === bass[0].note));
        assert.ok(events.slice(1).every((e) => e.struck.length === 1));
      });
    }
  }
});

test("the notes stay inside the keyboard windows the block voicing uses", () => {
  const { start, end } = KEY_RANGES["88"];
  const lo = Note.midi(start) ?? 0;
  const hi = Note.midi(end) ?? 0;
  const fig = brokenFigure(voiceSong(CHORDS, "full"), 4);
  for (const ev of fig) for (const n of ev.struck) assert.ok((Note.midi(n.note) ?? -1) >= lo && (Note.midi(n.note) ?? 999) <= hi);
});

test("the figure voices into steps the display can draw: one step per beat, bass held dim", () => {
  const steps = voiceFigure(brokenFigure(voiceSong(["C"], "beginner"), 3));
  assert.equal(steps.length, 3);
  assert.deepEqual(steps[0].left.map((n) => n.note), ["C3"]);
  assert.deepEqual(steps[1].heldLeft?.map((n) => n.note), ["C3"]);
  assert.deepEqual(steps[1].left, []);
  assert.deepEqual(steps.map((s) => s.name), ["C", "C", "C"]);
});

test("stepsPerChord is a whole number of at least one", () => {
  assert.equal(stepsPerChord(3), 3);
  assert.equal(stepsPerChord(4), 4);
  assert.equal(stepsPerChord(0), 1);
  assert.equal(stepsPerChord(Number.NaN), 1);
  assert.equal(stepsPerChord(2.6), 3);
});

test("chord and step indices map both ways, and two bars of one chord stay two chords", () => {
  assert.equal(stepOfChord(0, 3), 0);
  assert.equal(stepOfChord(5, 3), 15);
  assert.equal(chordOfStep(15, 3), 5);
  assert.equal(chordOfStep(17, 3), 5);
  assert.equal(chordOfStep(18, 3), 6);
  // chord -> first step -> chord is the identity, and no step lands in the wrong chord
  for (const per of [3, 4]) {
    for (let c = 0; c < 20; c++) {
      assert.equal(chordOfStep(stepOfChord(c, per), per), c);
      for (let b = 0; b < per; b++) assert.equal(chordOfStep(stepOfChord(c, per) + b, per), c);
    }
  }
  // chord c's events are exactly steps c*per .. c*per+per-1, even when neighbours share a name
  const steps = voiceSong(["C", "C", "G"], "beginner");
  const fig = brokenFigure(steps, 3);
  assert.deepEqual(fig.map((e) => chordOfStep(fig.indexOf(e), 3)), [0, 0, 0, 1, 1, 1, 2, 2, 2]);
  assert.deepEqual(fig.map((e) => e.label), ["C", "C", "C", "C", "C", "C", "G", "G", "G"]);
});

function fakeStore(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

test("the saved position is in chords, so it survives a toggle and a reload", () => {
  const store = fakeStore();
  const song = { title: "Amazing Grace", artist: "Traditional" };
  const total = 12;
  recordLoad({ ...song, capoNote: "", chords: Array(total).fill("C") }, null, "amazing-grace", store);

  // Broken chords on in 3/4, on the 2nd note of chord 7 (step 7*3+1 = 22)
  const per = 3;
  const step = 22;
  savePosition(song, chordOfStep(step, per), total, store);

  // A reload with broken chords on lands on that chord's first note...
  requestResume(0);
  const savedChord = takeResume(song, store, 100, total);
  assert.equal(savedChord, 7);
  assert.equal(stepOfChord(savedChord, per), 21);
  // ...and the same save resumes on the chord itself with it off.
  assert.equal(stepOfChord(savedChord, 1), 7);

  // The reverse: saved with it off at chord 4, resumed with it on in 4/4 at step 16.
  savePosition(song, 4, total, store);
  requestResume(0);
  assert.equal(stepOfChord(takeResume(song, store, 100, total), 4), 16);
  // The total is in chords too, so a song that gained verses starts from the top.
  assert.equal(takeResume(song, store, 100, total * 2), 0);
  assert.equal(takeResume(song, store, RESUME_WINDOW_MS + 1, total), 0);
});
