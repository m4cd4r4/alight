import test from "node:test";
import assert from "node:assert/strict";
import { Note } from "tonal";
import { accompanyFigure, addedNotesAt, canAccompany, leftHandChord } from "./accompany.ts";
import { LEFT_HAND } from "./hand-ranges.ts";
import { melody } from "../data/tune-figures.ts";
import { PD_LIBRARY } from "../data/pd-library.ts";
import { TUNES_YOU_KNOW } from "../data/genres.ts";

const names = (notes: { note: string }[] | undefined) => (notes ?? []).map((n) => n.note);

const LOWEST = LEFT_HAND.loMidi;
const HIGHEST = Note.midi("A#3")!;

test("the root is lowest, and only the chords that blur at C2 to Eb2 sit an octave higher", () => {
  assert.deepEqual(names(leftHandChord("C")), ["C3", "E3", "G3"]);
  assert.deepEqual(names(leftHandChord("D")), ["D3", "F#3", "A3"]);
  assert.deepEqual(names(leftHandChord("E")), ["E2", "G#2", "B2"]);
  assert.deepEqual(names(leftHandChord("F")), ["F2", "A2", "C3"]);
  assert.deepEqual(names(leftHandChord("G")), ["G2", "B2", "D3"]);
  assert.deepEqual(["C", "F", "G"].map((c) => leftHandChord(c).map((n) => n.finger).join("-")), ["5-3-1", "5-3-1", "5-3-1"]);
  assert.ok(leftHandChord("C").every((n) => n.hand === "left"));
});

test("a chord the tune would reach becomes an inversion that stays under it", () => {
  const at = (label: string, low: string) => names(leftHandChord(label, Note.midi(low)!));
  assert.deepEqual(at("C", "G#3"), ["C3", "E3", "G3"]);
  assert.deepEqual(at("C", "G3"), ["G2", "C3", "E3"]);
  assert.deepEqual(at("G", "G3"), ["G2", "B2", "D3"]);
  assert.deepEqual(at("D", "A3"), ["A2", "D3", "F#3"]);
  assert.deepEqual(leftHandChord("C", Note.midi("G3")!).map((n) => n.finger), [5, 2, 1]);
  assert.equal(at("C", "C2").length, 3, "a tune under every shape still gets a chord");
});

test("leftHandChord drops the seventh and keeps the triad", () => {
  assert.deepEqual(names(leftHandChord("E7")), ["E2", "G#2", "B2"]);
  assert.deepEqual(names(leftHandChord("Dmaj7")), ["D3", "F#3", "A3"]);
});

test("a slash bass is the lowest note, with the whole chord above it", () => {
  assert.deepEqual(names(leftHandChord("C/G")), ["G2", "C3", "E3"]);
  assert.deepEqual(names(leftHandChord("E/B")), ["B2", "E3", "G#3"]);
  assert.deepEqual(names(leftHandChord("C/E")), ["E2", "G2", "C3"]);
});

test("leftHandChord gives nothing for an empty or unparseable label", () => {
  assert.deepEqual(leftHandChord(""), []);
  assert.deepEqual(leftHandChord("not a chord"), []);
});

test("with no tune over it, every chord has its root lowest, between E2 and Bb3", () => {
  for (const root of ["C", "C#", "D", "D#", "E", "E#", "F", "F#", "G", "G#", "A", "A#", "Bb", "B"]) {
    for (const q of ["", "m", "dim", "7", "m7", "maj7", "m6", "dim7"]) {
      const midis = leftHandChord(root + q).map((n) => Note.midi(n.note)!);
      assert.equal(midis.length, 3, root + q);
      assert.equal(midis[0] % 12, Note.chroma(root), `${root}${q} root lowest`);
      assert.ok(midis[0] >= 40, `${root}${q} bottom ${midis[0]}`);
      assert.ok(midis[2] <= HIGHEST, `${root}${q} top ${midis[2]}`);
    }
  }
});

test("in the library no added chord reaches the tune or leaves C2 to Bb3", () => {
  for (const e of PD_LIBRARY) {
    if (!e.song.figure || !canAccompany(e.song.figure)) continue;
    const out = accompanyFigure(e.song.figure);
    for (const [i, ev] of out.entries()) {
      const tune = ev.struck.filter((x) => x.hand === "right").map((x) => Note.midi(x.note)!);
      for (const n of addedNotesAt(e.song.figure, out, i)) assert.ok(tune.every((t) => t > Note.midi(n)!), `${e.id} step ${i}: ${n} reaches the tune`);
      for (const n of [...ev.struck, ...(ev.held ?? [])].filter((x) => x.hand === "left")) {
        const m = Note.midi(n.note)!;
        assert.ok(m >= LOWEST && m <= HIGHEST, `${e.id} ${n.note}`);
      }
    }
  }
});

test("accompanyFigure strikes the chord on a label change and holds it after", () => {
  const out = accompanyFigure(melody(["@Am A4:1:1 C5:1:2 @E B4:1:4"]));
  assert.deepEqual(names(out[0].struck), ["A2", "C3", "E3", "A4"]);
  assert.deepEqual(names(out[1].struck), ["C5"]);
  assert.deepEqual(names(out[1].held), ["A2", "C3", "E3"]);
  assert.deepEqual(names(out[2].struck), ["E2", "G#2", "B2", "B4"]);
  assert.deepEqual(out[2].held ?? [], []);
});

test("accompanyFigure keeps beats and labels unchanged", () => {
  const src = melody(["@C C4:2:2 D4:0.5:3 @G B3:1.5:1"]);
  const out = accompanyFigure(src);
  assert.deepEqual(out.map((e) => e.beats), src.map((e) => e.beats));
  assert.deepEqual(out.map((e) => e.label), src.map((e) => e.label));
});

test("a step with its own left-hand notes is left alone, and the chord restrikes after", () => {
  const out = accompanyFigure(melody(["@C C4:1:2 E3:0.5:1:L C4:1:2"]));
  assert.deepEqual(names(out[1].struck), ["E3"]);
  assert.deepEqual(out[1].held ?? [], []);
  assert.deepEqual(names(out[2].struck), ["C3", "E3", "G3", "C4"]);
});

test("a figure with a left-hand part throughout gets nothing", () => {
  const own = PD_LIBRARY.filter((e) => e.song.figure && e.song.figure.every((ev) => [...ev.struck, ...(ev.held ?? [])].some((n) => n.hand === "left")));
  assert.ok(own.length > 0, "expected a library figure with its own left hand on every step");
  for (const e of own) {
    assert.equal(canAccompany(e.song.figure!), false, e.id);
    assert.deepEqual(accompanyFigure(e.song.figure!), e.song.figure, e.id);
  }
});

test("every Tunes-you-already-know figure has a left hand, its own or added", () => {
  let checked = 0;
  for (const t of TUNES_YOU_KNOW) {
    const figure = PD_LIBRARY.find((e) => e.id === t.id)?.song.figure;
    if (!figure) continue;
    checked++;
    const ownLeft = figure.every((ev) => [...ev.struck, ...(ev.held ?? [])].some((n) => n.hand === "left"));
    assert.ok(ownLeft || canAccompany(figure), t.id);
  }
  assert.ok(checked >= 14, `checked ${checked}`);
});

test("addedNotesAt names only the added chord, so scoring can leave it out", () => {
  const authored = melody(["@Am A4:1:1 C5:1:2 @E B4:1:4"]);
  const out = accompanyFigure(authored);
  assert.deepEqual([...addedNotesAt(authored, out, 0)], ["A2", "C3", "E3"]);
  assert.deepEqual([...addedNotesAt(authored, out, 1)], []);
  assert.deepEqual([...addedNotesAt(authored, out, 2)], ["E2", "G#2", "B2"]);
  assert.deepEqual([...addedNotesAt(authored, authored, 0)], []);
});
