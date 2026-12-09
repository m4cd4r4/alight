// Checks every melody in melodies.ts against the song it belongs to: bars as long as
// the metre says, notes in a beginner's range, every note under a chord, words that
// fit the notes of their line. Runs over whatever is listed, so a melody added later
// is held to the same rules without a new test.
import test from "node:test";
import assert from "node:assert/strict";
import { Note } from "tonal";
import { labelFromChart, lineStartsFromChart, lineStartsFromCounts, pickupBeats } from "../music/melody-form.ts";
import { lineSyllables } from "../music/lyric-fit.ts";
import { MELODIES } from "./melodies.ts";
import { LIBRARY } from "./library.ts";
import { PD_LYRICS } from "./pd-lyrics.ts";
import { PD_VERSES } from "./pd-verses.ts";
import { SONG_FORMS } from "./song-forms.ts";
import { melody } from "./tune-figures.ts";

/** The right hand a beginner reads: G3 to C6 (a ledger line or two either side of the staff). */
const LOW = Note.midi("G3")!;
const HIGH = Note.midi("C6")!;
const EPS = 1e-6;

const entries = Object.entries(MELODIES);

test("every melody belongs to a library song with a form", () => {
  for (const [id] of entries) {
    assert.ok(LIBRARY.some((e) => e.id === id), `${id}: not a library song`);
    assert.ok(SONG_FORMS[id], `${id}: no entry in song-forms.ts`);
  }
});

test("the shipped song plays its melody: every pass, every verse", () => {
  for (const [id, spec] of entries) {
    const song = LIBRARY.find((e) => e.id === id)!.song;
    const pass = melody(spec.bars);
    assert.equal(song.figure?.length, pass.length * SONG_FORMS[id].passes, `${id}: figure length`);
    assert.equal(song.figureBpm, spec.bpm, `${id}: tempo`);
    assert.equal(song.beatsPerBar, SONG_FORMS[id].beatsPerBar, `${id}: metre`);
    assert.equal(song.barChords, true, `${id}: bar chords`);
  }
});

test("bars are as long as the metre: a pick-up first, a last bar as printed", () => {
  for (const [id, spec] of entries) {
    const bpb = SONG_FORMS[id].beatsPerBar;
    const pass = melody(spec.bars);
    const bars: number[] = [];
    for (const e of pass) {
      if (e.barStart) bars.push(0);
      bars[bars.length - 1] += e.beats;
    }
    assert.equal(bars.length, spec.bars.length, `${id}: a bar string with no notes`);
    const pick = pickupBeats(pass, bpb);
    bars.forEach((beats, i) => {
      const last = i === bars.length - 1;
      if (i === 0 && pick > 0) return;
      // With a pick-up the last bar may be written short, so it and the pick-up make one bar.
      const ok = Math.abs(beats - bpb) < EPS || (last && pick > 0 && Math.abs(beats - (bpb - pick)) < EPS) || (last && pick === 0 && beats < bpb + EPS);
      assert.ok(ok, `${id}: bar ${i + 1} has ${beats} beats in a bar of ${bpb}`);
    });
  }
});

test("every note is in a beginner's range, fingered, and under a chord", () => {
  for (const [id, spec] of entries) {
    const pass = spec.chart ? labelFromChart(melody(spec.bars), spec.chart) : melody(spec.bars);
    for (const [i, e] of pass.entries()) {
      assert.ok(e.label, `${id}: step ${i} has no chord`);
      assert.ok(e.beats > 0, `${id}: step ${i} has no length`);
      for (const n of e.struck) {
        const m = Note.midi(n.note)!;
        assert.ok(m >= LOW && m <= HIGH, `${id}: step ${i} ${n.note} is out of range`);
        assert.ok(n.finger >= 1 && n.finger <= 5, `${id}: step ${i} bad finger`);
        assert.equal(n.hand, "right", `${id}: step ${i} is not the right hand`);
      }
    }
  }
});

test("the lines of words cover the tune and every verse fits its notes", () => {
  for (const [id, spec] of entries) {
    const pass = melody(spec.bars);
    const starts = spec.chart ? lineStartsFromChart(pass, spec.chart) : spec.lineNotes ? lineStartsFromCounts(spec.lineNotes) : null;
    const stanzas: string[][] | null = spec.chart
      ? spec.chart.stanzas
      : PD_LYRICS[id]
        ? [PD_LYRICS[id].map((l) => l.text), ...(PD_VERSES[id] ?? [])]
        : null;
    if (!stanzas) continue; // a chords-only song's tune has no words to fit
    assert.ok(starts, `${id}: it has words, so it needs lineNotes`);
    if (spec.lineNotes) assert.equal(spec.lineNotes.reduce((a, b) => a + b, 0), pass.length, `${id}: lineNotes must add up to the notes`);
    assert.ok(starts.every((s, i) => i === 0 || s > starts[i - 1]), `${id}: lines must start in order`);
    const textOf = (i: number) => spec.lineText?.[i] ?? i;
    const passes = SONG_FORMS[id].passes;
    for (let v = 0; v < Math.min(passes, stanzas.length); v++) {
      starts.forEach((from, i) => {
        const text = stanzas[v][textOf(i)];
        assert.ok(text, `${id}: verse ${v + 1} has no line ${textOf(i) + 1}`);
        const notes = (starts[i + 1] ?? pass.length) - from;
        const sung = notes - (spec.melisma?.[i] ?? 0); // notes that carry a syllable of their own
        const loose = !!spec.longLines?.some(([verse, line]) => verse === v + 1 && line === i + 1);
        const found = lineSyllables(text);
        const where = `${id}: verse ${v + 1} line ${i + 1} "${text}" has ${found} syllables over ${sung} syllable notes`;
        // A line listed in longLines must really be one that does not split; a stale entry fails.
        if (loose) assert.notEqual(found, sung, `${where} - it fits, so drop it from longLines`);
        else assert.equal(found, sung, where);
      });
    }
  }
});
