// Run with: npm test (Node's built-in runner; Node strips the TS types).
import test from "node:test";
import assert from "node:assert/strict";
import { AMAZING_GRACE_CHART, amazingGrace } from "../data/amazing-grace.ts";
import { withMelody } from "../data/melodies.ts";
import { melody } from "../data/tune-figures.ts";
import { accompanyFigure } from "./accompany.ts";
import { voiceFigure } from "./figure.ts";
import { expandMelody, labelFromChart, lineStartsFromChart, lineStartsFromCounts, pickupBeats } from "./melody-form.ts";
import { FORM_4_4, FORM_GRACE, GRACE_LIKE, TWINKLE_LIKE, TWINKLE_LIKE_STANZAS, graceLikeBars } from "./melody-test-utils.ts";
import { countSyllables, lineSyllables } from "./lyric-fit.ts";
import { partAt, partLabel } from "./form.ts";
import { barRanges } from "./staff-bars.ts";
import type { NoteEvent, Song } from "./types.ts";

const BASE: Song = { title: "Fixture", artist: "Traditional", capoNote: "", chords: ["C", "F", "C", "G", "C"] };
const beatsOf = (events: NoteEvent[]) => events.reduce((sum, e) => sum + e.beats, 0);
const left = (e: NoteEvent) => e.struck.filter((n) => n.hand === "left");

// ---- Bar marks ---------------------------------------------------------------------

test("melody marks the first note of each bar string, and a bar opening on a rest marks its first note", () => {
  const ev = melody(["@C C4:1:1 D4:1:2", "r:1 E4:1:3 F4:1:4", "G4:2:5"]);
  assert.deepEqual(ev.map((e) => !!e.barStart), [true, false, true, false, true]);
  // A rest at the head of a bar is folded into the note before it.
  assert.equal(ev[1].beats, 2);
});

test("voiceFigure carries the bar marks to the steps", () => {
  const steps = voiceFigure(melody(["@C C4:1:1 D4:1:2", "E4:2:3"]));
  assert.deepEqual(steps.map((s) => !!s.barStart), [true, false, true]);
});

// ---- Every pass, with its verse label -------------------------------------------------

test("the tune plays once per verse, labelled Verse n of N, in steps", () => {
  const pass = melody(TWINKLE_LIKE.bars);
  assert.equal(pass.length, 14);
  const full = expandMelody({ pass, passes: 3, beatsPerBar: 4 });
  assert.equal(full.figure.length, 42);
  assert.deepEqual(full.parts.map((p) => [p.start, p.length, partLabel(p)]), [
    [0, 14, "Verse 1 of 3"],
    [14, 14, "Verse 2 of 3"],
    [28, 14, "Verse 3 of 3"],
  ]);
  assert.equal(partLabel(partAt(full.parts, 20)!), "Verse 2 of 3");
  // Each pass is the same notes.
  const notes = (from: number) => full.figure.slice(from, from + 14).map((e) => e.struck.map((n) => n.note).join());
  assert.deepEqual(notes(14), notes(0));
  assert.deepEqual(notes(28), notes(0));
});

test("passes that share a verse, and named sections, follow the song's form", () => {
  const pass = melody(TWINKLE_LIKE.bars);
  const twice = expandMelody({ pass, passes: 4, passesPerVerse: 2, beatsPerBar: 4 });
  assert.deepEqual(twice.parts.map((p) => [p.start, p.length, partLabel(p)]), [[0, 28, "Verse 1 of 2"], [28, 28, "Verse 2 of 2"]]);
  const named = expandMelody({ pass, passes: 3, beatsPerBar: 4, sections: ["Chorus", "Verse", "Chorus"] });
  assert.deepEqual(named.parts.map(partLabel), ["Chorus 1 of 2", "Verse", "Chorus 2 of 2"]);
});

// ---- Words on the notes that sing them -------------------------------------------------

test("every verse's lines start on the note that begins them", () => {
  const pass = melody(TWINKLE_LIKE.bars);
  const full = expandMelody({
    pass,
    passes: 3,
    beatsPerBar: 4,
    lineStarts: lineStartsFromCounts(TWINKLE_LIKE.lineNotes!),
    stanzas: TWINKLE_LIKE_STANZAS,
  });
  assert.deepEqual(full.lyricLines?.map((l) => l.at), [0, 7, 14, 21, 28, 35]);
  assert.deepEqual(full.lyricLines?.map((l) => l.text), TWINKLE_LIKE_STANZAS.flat());
  // The note a line starts on is the one that opens its phrase: line 2 starts on F4 (bar 3, "how").
  assert.equal(full.figure[7].struck[0].note, "F4");
  assert.equal(full.figure[21].struck[0].note, "F4");
});

test("a tune that repeats a line's words carries them again on the repeat", () => {
  const pass = melody(TWINKLE_LIKE.bars);
  const full = expandMelody({
    pass,
    passes: 2,
    beatsPerBar: 4,
    lineStarts: [0, 4, 8, 11],
    lineText: [0, 1, 0, 1],
    stanzas: [["a", "b"], ["c", "d"]],
  });
  assert.deepEqual(full.lyricLines?.map((l) => [l.text, l.at]), [["a", 0], ["b", 4], ["a", 8], ["b", 11], ["c", 14], ["d", 18], ["c", 22], ["d", 25]]);
});

test("a verse whose words are missing plays without words, as expandVerses does", () => {
  const pass = melody(TWINKLE_LIKE.bars);
  const full = expandMelody({ pass, passes: 3, beatsPerBar: 4, lineStarts: [0, 7], stanzas: [["a", "b"], ["c", "d"]] });
  assert.deepEqual(full.lyricLines?.map((l) => l.text), ["a", "b", "c", "d"]);
});

test("each line of words has as many syllables as its line of the tune has notes", () => {
  const counts = TWINKLE_LIKE.lineNotes!;
  for (const stanza of TWINKLE_LIKE_STANZAS) {
    stanza.forEach((line, i) => assert.equal(lineSyllables(line), counts[i], line));
  }
  // The check can tell: a longer line does not fit.
  assert.notEqual(lineSyllables("He could not see which way to go"), 7);
});

test("the syllable count handles the words these tunes use", () => {
  const words: [string, number][] = [
    ["twinkle", 2], ["little", 2], ["star", 1], ["wonder", 2], ["diamond", 2], ["are", 1], ["grace", 1], ["amazing", 3],
    ["saved", 1], ["wretch", 1], ["relieved", 2], ["believed", 2], ["snares", 1], ["dangers", 2], ["through", 1], ["wanted", 2],
    ["peace", 1], ["called", 1], ["traveller", 2], ["whole", 1], ["tables", 2], ["troubled", 2], ["graces", 2], ["agree", 2], ["joy", 1], ["I", 1], ["'Twas", 1],
  ];
  for (const [w, n] of words) assert.equal(countSyllables(w), n, w);
});

// ---- A hymn with a pick-up, built from its bar chart ---------------------------------------

test("a pick-up is a bar of its own, and the last bar gives its beat to the next verse", () => {
  const pass = melody(graceLikeBars(3));
  assert.equal(pickupBeats(pass, 3), 1);
  assert.equal(pickupBeats(melody(TWINKLE_LIKE.bars), 4), 0);
  const full = expandMelody({ pass, passes: 6, beatsPerBar: 3 });
  assert.equal(full.figure.length, 6 * pass.length);
  // 6 x 42 beats and the final verse's closing beat, the length of the chart's own timeline.
  assert.equal(beatsOf(full.figure), 6 * 42 + 1);
  assert.equal((beatsOf(full.figure) * 60) / 80, amazingGrace.timeline.duration);
  // A last bar already written short is left alone, and the final verse holds it to the full bar.
  const short = expandMelody({ pass: melody(graceLikeBars(2)), passes: 6, beatsPerBar: 3 });
  assert.equal(beatsOf(short.figure), 6 * 42 + 1);
  assert.equal(short.figure.at(-1)!.beats, 3);
  assert.equal(short.figure[melody(graceLikeBars(2)).length - 1].beats, 2);
});

test("a figure's total beats: every non-final pass runs into the next pick-up exactly", () => {
  const full = expandMelody({ pass: melody(graceLikeBars(3)), passes: 3, beatsPerBar: 3 });
  const bars: number[] = [];
  for (const e of full.figure) {
    if (e.barStart) bars.push(0);
    bars[bars.length - 1] += e.beats;
  }
  // pick-up 1, then bars of 3: the last bar of a non-final pass is 2 beats and the next
  // pick-up joins it (no bar mark of its own), so the staff draws one bar of 3.
  assert.deepEqual(bars, [1, ...Array(bars.length - 1).fill(3)]);
  assert.equal(bars.length, 1 + 3 * 14);
  assert.equal(full.figure.filter((e) => e.barStart).length, bars.length);
});

test("the chart supplies each note's chord and where each line starts", () => {
  const pass = labelFromChart(melody(graceLikeBars(3)), AMAZING_GRACE_CHART);
  const label = (i: number) => pass[i].label;
  assert.equal(label(0), "G"); // the pick-up
  assert.equal(label(4), "G/D"); // bar 2 beat 1
  assert.equal(label(5), "G/D"); // bar 2 beat 2: the chord holds
  assert.equal(label(6), "D7"); // bar 2 beat 3
  assert.equal(label(7), "Em"); // bar 3 beat 1
  assert.equal(label(9), "C"); // bar 3 beat 3
  // Bar 4 beat 3 is where "That saved a wretch like me" starts: the pick-up of line 2.
  assert.deepEqual(lineStartsFromChart(pass, AMAZING_GRACE_CHART), [0, 12, 21, 33]);
  // A chart song labels every note.
  assert.ok(pass.every((e) => e.label));
});

test("Amazing Grace as a melody: six verses in 3/4 with all 24 lines on their notes", () => {
  const song = withMelody({ title: "Amazing Grace", artist: "Traditional", capoNote: "", chords: ["G"] }, GRACE_LIKE(), FORM_GRACE);
  assert.equal(song.figureBpm, 80);
  assert.equal(song.beatsPerBar, 3);
  assert.equal(song.figure!.length, 6 * 41);
  assert.deepEqual(song.parts!.map(partLabel), [1, 2, 3, 4, 5, 6].map((n) => `Verse ${n} of 6`));
  assert.equal(song.parts!.at(-1)!.start + song.parts!.at(-1)!.length, song.figure!.length);
  assert.equal(song.lyricLines!.length, 24);
  assert.deepEqual(song.lyricLines!.slice(0, 5).map((l) => l.at), [0, 12, 21, 33, 41]);
  assert.equal(song.lyricLines![0].text, AMAZING_GRACE_CHART.stanzas[0][0]);
  assert.equal(song.lyricLines![23].text, AMAZING_GRACE_CHART.stanzas[5][3]);
  // The chart's own lyric placement: every stanza's first line opens its verse.
  for (const p of song.parts!) assert.ok(song.lyricLines!.some((l) => l.at === p.start));
});

// ---- A library song with its melody ------------------------------------------------------

test("withMelody replaces the chord-placed words with words on the notes, and keeps the rest", () => {
  const withWords: Song = { ...BASE, lyricLines: [{ text: "old", at: 0 }] };
  const song = withMelody(withWords, TWINKLE_LIKE, FORM_4_4(3), TWINKLE_LIKE_STANZAS);
  // The chords listed are the tune's own, one pass of its labels with a run counted once.
  assert.deepEqual(song.chords, ["C", "F", "C", "F", "C", "G", "C"]);
  assert.equal(song.figureBpm, 100);
  assert.equal(song.beatsPerBar, 4);
  assert.equal(song.barChords, true);
  assert.equal(song.figure!.length, 42);
  assert.deepEqual(song.lyricLines!.map((l) => l.at), [0, 7, 14, 21, 28, 35]);
  // Without words there are none, and the chord-placed words are not left behind.
  assert.equal(withMelody(withWords, TWINKLE_LIKE, FORM_4_4(2)).lyricLines, undefined);
});

test("the left hand plays the chords under every verse, and Melody only drops them", () => {
  const song = withMelody(BASE, TWINKLE_LIKE, FORM_4_4(3), TWINKLE_LIKE_STANZAS);
  const authored = song.figure!;
  assert.ok(authored.every((e) => left(e).length === 0), "the melody is the right hand alone");
  const played = accompanyFigure(authored, song.barChords);
  // Struck on the first step of every bar, in every verse.
  const barStarts = played.filter((e) => e.barStart);
  assert.equal(barStarts.length, 12);
  assert.ok(barStarts.every((e) => left(e).length === 3));
  // Between bar starts the chord rings, not struck again.
  assert.ok(played.filter((e) => !e.barStart && e.label === played[played.indexOf(e) - 1].label).every((e) => left(e).length === 0));
  // The first bar's chord is the first label, C.
  assert.deepEqual(left(played[0]).map((n) => n.note), ["C2", "E2", "G2"]);
  // Without bar chords the chord is struck only where the harmony changes: 7 times in the
  // first verse, 6 in each later one (they open on the chord the last one closed on).
  assert.equal(accompanyFigure(authored).filter((e) => left(e).length > 0).length, 19);
  // With them: every bar start, plus the harmony changes inside a bar (3 a verse).
  assert.equal(played.filter((e) => left(e).length > 0).length, 12 + 9);
});

test("a figure played through its bars gives the staff one bar of the score each", () => {
  const song = withMelody(BASE, TWINKLE_LIKE, FORM_4_4(3));
  const steps = voiceFigure(accompanyFigure(song.figure!, true));
  const ranges = barRanges(steps, 1, true);
  assert.equal(ranges.length, 12);
  assert.deepEqual(ranges.slice(0, 4), [{ start: 0, end: 3 }, { start: 4, end: 6 }, { start: 7, end: 10 }, { start: 11, end: 13 }]);
  assert.equal(ranges.at(-1)!.end, steps.length - 1);
  // A bar's chord is its first label.
  assert.equal(steps[ranges[1].start].name, "F");
});
