import test from "node:test";
import assert from "node:assert/strict";
import { Note } from "tonal";
import { accompanyFigure, addedNotesAt, canAccompany, leftHandChord } from "./accompany.ts";
import { LEFT_HAND } from "./hand-ranges.ts";
import { melody } from "../data/tune-figures.ts";
import { PD_LIBRARY } from "../data/pd-library.ts";
import { TUNES_YOU_KNOW } from "../data/genres.ts";

const names = (notes: { note: string }[] | undefined) => (notes ?? []).map((n) => n.note);

test("leftHandChord voices a root-position triad below the right hand", () => {
  assert.deepEqual(names(leftHandChord("Am")), ["A2", "C3", "E3"]);
  assert.deepEqual(names(leftHandChord("C")), ["C2", "E2", "G2"]);
  assert.deepEqual(leftHandChord("C").map((n) => n.finger), [5, 3, 1]);
  assert.ok(leftHandChord("C").every((n) => n.hand === "left"));
});

test("leftHandChord drops the seventh and keeps the triad", () => {
  assert.deepEqual(names(leftHandChord("E7")), ["E2", "G#2", "B2"]);
  assert.deepEqual(names(leftHandChord("Dmaj7")), ["D2", "F#2", "A2"]);
});

test("leftHandChord puts a slash bass lowest and stays in the window", () => {
  assert.deepEqual(names(leftHandChord("C/G")), ["G2", "C3", "E3"]);
  assert.deepEqual(names(leftHandChord("E/B")), ["B2", "E3"]);
});

test("B and Bb chords invert to stay above C2", () => {
  assert.deepEqual(names(leftHandChord("Bm")), ["D2", "F#2", "B2"]);
  assert.deepEqual(names(leftHandChord("Bb")), ["D2", "F2", "A#2"]);
  assert.deepEqual(leftHandChord("Bm").map((n) => n.finger), [5, 3, 1]);
});

test("leftHandChord gives nothing for an empty or unparseable label", () => {
  assert.deepEqual(leftHandChord(""), []);
  assert.deepEqual(leftHandChord("not a chord"), []);
});

test("every chord sits inside the left-hand window, top and bottom", () => {
  for (const root of ["C", "C#", "D", "D#", "E", "E#", "F", "F#", "G", "G#", "A", "A#", "Bb", "B"]) {
    for (const q of ["", "m", "dim", "7", "m7", "maj7", "m6", "dim7"]) {
      const midis = leftHandChord(root + q).map((n) => Note.midi(n.note)!);
      assert.equal(midis.length, 3, root + q);
      assert.ok(midis[0] >= LEFT_HAND.loMidi, `${root}${q} bottom ${midis[0]}`);
      assert.ok(midis[2] <= LEFT_HAND.hiMidi, `${root}${q} top ${midis[2]}`);
    }
  }
});

test("every left-hand note in the accompanied library stays in the window", () => {
  for (const e of PD_LIBRARY) {
    if (!e.song.figure || !canAccompany(e.song.figure)) continue;
    for (const ev of accompanyFigure(e.song.figure)) {
      for (const n of [...ev.struck, ...(ev.held ?? [])].filter((x) => x.hand === "left")) {
        const m = Note.midi(n.note)!;
        assert.ok(m >= LEFT_HAND.loMidi && m <= LEFT_HAND.hiMidi, `${e.id} ${n.note}`);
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
  assert.deepEqual(names(out[2].struck), ["C2", "E2", "G2", "C4"]);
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
