// Note sequences for the "Tunes you already know" pieces: the melody each modern
// song reused, as printed in a public-domain score (sources in
// library-sources.ts). Right hand only unless a bar says otherwise; the harmony
// label on each note is read from the accompaniment in the same score.
//
// Bar notation, one string per bar:
//   "E5:0.25:5"  note : beats (quarter = 1) : finger
//   "E3:0.5:1:L" the same, played by the other hand
//   "G3+A#3:1:1+3"  notes struck together, fingers in the same order
//   "r:0.25"     a rest, folded into the previous note so every step strikes
//   "@Am"        the harmony label for the notes that follow
// The first note struck in each bar string is marked `barStart`, so the staff
// draws one bar of music per string.
// Pitches may be written with flats; they are stored sharp-spelled.

import { Note } from "tonal";
import type { FigureNote, Hand, NoteEvent } from "../music/types.ts";

const sharp = (n: string): string => Note.fromMidiSharps(Note.midi(n) ?? NaN);

/** Build a figure from bar strings (see the notation above). */
export function melody(bars: string[], hand: Hand = "right"): NoteEvent[] {
  const events: NoteEvent[] = [];
  let label = "";
  for (const bar of bars) {
    let first = true;
    for (const tok of bar.trim().split(/\s+/)) {
      if (tok.startsWith("@")) { label = tok.slice(1); continue; }
      const [notes, beatsStr, fingers = "", other] = tok.split(":");
      const beats = Number(beatsStr);
      if (notes === "r") {
        const prev = events[events.length - 1];
        if (!prev) throw new Error(`melody: a rest cannot open a figure (${tok})`);
        prev.beats += beats;
        continue;
      }
      const fs = fingers.split("+").map(Number);
      const by: Hand = other ? (hand === "right" ? "left" : "right") : hand;
      const struck: FigureNote[] = notes.split("+").map((n, i) => ({ note: sharp(n), hand: by, finger: fs[i] }));
      events.push({ struck, beats, label, ...(first ? { barStart: true } : {}) });
      first = false;
    }
  }
  return events;
}

// Für Elise, pick-up and bars 1-8 (Breitkopf & Härtel 1888 via Mutopia, checked
// against a second transcription). The left hand is silent in bars 1 and 5; the
// melody there spells E7.
export const furEliseTheme = (): NoteEvent[] => melody([
  "@E7 E5:0.25:5 D#5:0.25:4",
  "E5:0.25:5 D#5:0.25:4 E5:0.25:5 B4:0.25:2 D5:0.25:4 C5:0.25:3",
  "@Am A4:0.5:1 r:0.25 C4:0.25:1 E4:0.25:2 A4:0.25:3",
  "@E B4:0.5:4 r:0.25 E4:0.25:1 G#4:0.25:3 B4:0.25:4",
  "@Am C5:0.5:5 r:0.25 E4:0.25:1 E5:0.25:5 D#5:0.25:4",
  "@E7 E5:0.25:5 D#5:0.25:4 E5:0.25:5 B4:0.25:2 D5:0.25:4 C5:0.25:3",
  "@Am A4:0.5:1 r:0.25 C4:0.25:1 E4:0.25:2 A4:0.25:3",
  "@E B4:0.5:4 r:0.25 E4:0.25:1 C5:0.25:5 B4:0.25:4",
  "@Am A4:1.5:3",
]);

// Pachelbel's Canon, Violin I's first entry (bars 3-8 of the three-violin score,
// Mutopia), over the ground bass D A Bm F#m | G D G A.
export const canonEntry = (): NoteEvent[] => melody([
  "@D F#5:1:3 @A E5:1:2 @Bm D5:1:1 @F#m C#5:1:3",
  "@G B4:1:2 @D A4:1:1 @G B4:1:2 @A C#5:1:3",
  "@D D5:1:4 @A C#5:1:3 @Bm B4:1:2 @F#m A4:1:1",
  "@G G4:1:3 @D F#4:1:2 @G G4:1:3 @A E4:1:1",
  "@D D4:0.5:1 F#4:0.5:2 @A A4:0.5:4 G4:0.5:3 @Bm F#4:0.5:2 D4:0.5:1 @F#m F#4:0.5:3 E4:0.5:2",
  "@G D4:0.5:2 B3:0.5:1 @D D4:0.5:2 A4:0.5:4 @G G4:0.5:3 B4:0.5:5 @A A4:0.5:4 G4:0.5:3",
]);

// Pathétique Sonata, 2nd movement, bars 1-8: the top voice of the right hand
// (Mutopia from Berners 1908 / Peters 1910, bars 1-5 checked against Schirmer).
export const pathetiqueTheme = (): NoteEvent[] => melody([
  "@Ab C4:1:3 @Eb7 Bb3:1:2",
  "@Ab Eb4:1.5:5 @Eb Db4:0.5:4",
  "@Ab C4:0.5:1 @Eb Eb4:0.5:2 @Fm Ab4:0.5:4 @Bb Bb4:0.5:5",
  "@Eb Eb4:1.5:2 E4:0.5:3",
  "@Eb7 F4:1:4 Bb3:0.75:1 C4:0.125:2 Db4:0.125:3",
  "@Ab Eb4:1:4 @F7 A3:1:1",
  "@Bbm Db4:1:5 @Eb7 C4:0.25:4 Bb3:0.25:3 Ab3:0.25:2 G3:0.25:1",
  "@Ab G3+Bb3:1:1+3 Ab3:0.5:2 r:0.5",
]);

// Prelude in C (WTC I), bars 1-4 as written: in each half-bar the left hand
// holds two notes and the right hand plays the six-note figure over them
// (Mutopia, checked note by note against a second file).
function preludeBar(label: string, lh: [string, string], rh: [string, string, string]): NoteEvent[] {
  const [low, mid] = lh.map((n, i): FigureNote => ({ note: n, hand: "left", finger: i === 0 ? 5 : 3 }));
  const fingers = [1, 3, 5];
  const half: NoteEvent[] = [
    { struck: [low], beats: 0.25, label },
    { struck: [mid], held: [low], beats: 0.25, label },
    ...[...rh, ...rh].map((n, i): NoteEvent => ({
      struck: [{ note: n, hand: "right", finger: fingers[i % 3] }],
      held: [low, mid],
      beats: 0.25,
      label,
    })),
  ];
  const bar = [...half, ...half];
  bar[0] = { ...bar[0], barStart: true };
  return bar;
}
export const preludeOpening = (): NoteEvent[] => [
  ...preludeBar("C", ["C4", "E4"], ["G4", "C5", "E5"]),
  ...preludeBar("Dm7", ["C4", "D4"], ["A4", "D5", "F5"]),
  ...preludeBar("G7", ["B3", "D4"], ["G4", "D5", "F5"]),
  ...preludeBar("C", ["C4", "E4"], ["G4", "C5", "E5"]),
];

// Air (Orchestral Suite No. 3), Violin I bars 1-6 (Mutopia from the
// Bach-Gesellschaft score). Two grace notes in bar 2 are left out.
export const airTheme = (): NoteEvent[] => melody([
  "@D F#5:4.5:4",
  "@G B5:0.25:5 G5:0.25:4 @E E5:0.25:3 D5:0.25:2 C#5:0.25:1 D5:0.25:2 @A C#5:1:1 A4:1:2",
  "@F#m7 A5:2.25:5 @D#dim7 F#5:0.25:4 C5:0.25:2 B4:0.25:1 E5:0.25:4 D#5:0.25:3 A5:0.25:5 G5:0.25:4",
  "@E7 G5:2.25:5 @A E5:0.25:4 B4:0.25:2 A4:0.25:1 D5:0.25:3 C#5:0.25:2 G5:0.25:5 F#5:0.25:4",
  "@D F#5:1.5:3 G#5:0.25:4 A5:0.25:5 @Bm7 D5:0.5:1 D5:0.125:1 E5:0.125:2 F#5:0.5:3 @E7 E5:0.25:2 E5:0.25:2 D5:0.25:1",
  "@A C#5:0.25:3 B4:0.25:2 B4:0.125:2 C#5:0.125:3 D5:0.75:4 C#5:0.25:3 B4:0.25:2 A4:2:1",
]);

// Minuet in G (BWV Anh. 114), bars 1-8 (Mutopia from the Bach-Gesellschaft
// score). Ornaments are left out.
export const minuetTheme = (): NoteEvent[] => melody([
  "@G D5:1:5 G4:0.5:1 A4:0.5:2 B4:0.5:3 C5:0.5:4",
  "D5:1:5 G4:1:1 G4:1:1",
  "@C E5:1:5 C5:0.5:1 D5:0.5:2 E5:0.5:3 F#5:0.5:4",
  "@G G5:1:5 G4:1:1 G4:1:1",
  "@Am C5:1:4 D5:0.5:5 C5:0.5:4 B4:0.5:3 A4:0.5:2",
  "@G B4:1:3 C5:0.5:4 B4:0.5:3 A4:0.5:2 G4:0.5:1",
  "@D F#4:1:2 @G G4:0.5:1 A4:0.5:2 B4:0.5:3 G4:0.5:1",
  "@D7 A4:3:2",
]);

// Pavane, the flute melody, bars 2-9 of the flute and guitar arrangement
// (Mutopia, from Hamelle 1901). Harmony read from the guitar part. Bar 5's
// C#4 is as printed in this edition, an octave below the C#5 that follows.
export const pavaneTheme = (): NoteEvent[] => melody([
  "@F#m F#4:1.75:1 G#4:0.25:2 @Dmaj7 A4:1.75:3 B4:0.25:4",
  "@E A4:0.5:3 G#4:0.5:2 A4:0.5:3 F#4:0.5:1 @C#m7 G#4:1.75:2 A4:0.25:3",
  "@D G#4:0.5:2 F#4:0.5:1 G#4:0.5:2 E4:0.5:1 @Bm7 F#4:1.5:2 E#4:0.5:1",
  "@C# C#4:4:1",
  "@F#m C#5:1.75:1 D5:0.25:2 E5:1.75:3 F#5:0.25:4",
  "@Bm7 E5:0.5:3 D5:0.5:2 E5:0.5:3 C#5:0.5:1 @Em7 D5:1.75:2 E5:0.25:3",
  "@A7 D5:0.5:2 C#5:0.5:1 D5:0.5:2 B4:0.5:1 @D C#5:1.5:2 B#4:0.5:1",
  "@C#7 C#5:3:2 r:1",
]);

// String Quartet K. 575, 1st movement, Violin I bars 1-8 (OpenScore, CC0).
// Harmony from Violin II and viola; grace notes are left out.
const T = 1 / 6; // one note of a sixteenth-note triplet
export const k575Theme = (): NoteEvent[] => melody([
  "@D D5:4:1",
  "@D7 F#5:2:3 A5:2:5",
  "@G G5:4:4",
  "@A7 E5:2:2 C#5:2:1",
  `@D D5:0.5:3 E5:0.5:4 F#5:0.5:5 C#5:0.5:2 D5:0.5:3 A4:0.5:1 B4:0.5:2 F#4:0.5:1`,
  "@A7 A4:3:4 G4:0.5:3 F#4:0.25:2 G4:0.25:3",
  `@D F#4:1:1 r:0.75 @Bm A#4:0.25:4 B4:1.5:5 A4:${T}:4 G4:${T}:3 F#4:${T}:2`,
  `@E E4:1:1 r:0.75 @A G#4:0.25:3 A4:1.5:4 G4:${T}:3 F#4:${T}:2 E4:${T}:1`,
]);

// Largo al factotum, Figaro's entry, bars 1-4 (Schirmer 1900 vocal score).
// Harmony from the piano reduction under the voice.
export const factotumEntry = (): NoteEvent[] => melody([
  "@C C4:2:2 D4:0.5:3 B3:0.5:1",
  "C4:0.5:2 D4:0.5:3 B3:0.5:1 C4:0.5:2 D4:0.5:3 B3:0.5:1",
  "C4:0.5:2 r:1 @E E4:1.5:4",
  "E3:0.5:1:L r:2.5",
]);

// Sonatina Op. 36 No. 5, rondo theme: pick-up and bars 1-8 (Schirmer 1902,
// ed. Kleinmichel). Harmony from the left-hand dyads.
export const sonatinaRondo = (): NoteEvent[] => melody([
  "@G G5:0.25:1 A5:0.25:2 B5:0.25:3 C6:0.25:4",
  "D6:1:5 C6:0.25:4 B5:0.25:3 A5:0.25:2 G5:0.25:1",
  "@D F#5:1:3 G5:0.25:4 F#5:0.25:3 E5:0.25:2 D5:0.25:1",
  "@G G5:0.5:4 G5:0.5:4 A5:0.25:5 G5:0.25:4 F#5:0.25:3 G5:0.25:4",
  "@D A5:1:1 A5:0.25:1 B5:0.25:2 C6:0.25:3 D6:0.25:4",
  "@D7 E6:1:5 D6:0.25:4 C6:0.25:3 B5:0.25:2 A5:0.25:1",
  "@G D6:0.5:5 D6:0.5:5 C6:0.25:4 B5:0.25:3 A5:0.25:2 G5:0.25:1",
  "@D7 C6:0.5:5 C6:0.5:5 B5:0.25:4 A5:0.25:3 G5:0.25:2 F#5:0.25:1",
  "@G G5:0.5:2 r:0.5 G4:0.25:1 A4:0.25:2 B4:0.25:3 C5:0.25:4",
]);

// Galop infernal, the opening galop theme, bars 1-8 with the first ending
// (vocal score plate 10779, checked against Heugel 1874). Grace notes are left out.
export const galopTheme = (): NoteEvent[] => melody([
  "@A7 A4:0.5:1 E5:0.5:4 E5:0.5:4 F#5:0.5:5",
  "@D E5:0.5:4 D5:0.5:3 D5:0.5:3 F#5:0.5:5",
  "@G G5:0.5:1 B5:0.5:3 D6:0.5:5 B5:0.5:3",
  "@D B5:0.5:3 A5:0.5:2 A5:1:2",
  "@A7 B5:0.5:5 C#5:0.5:1 C#5:0.5:1 B5:0.5:5",
  "@D A5:0.5:5 D5:0.5:1 D5:0.5:1 F#5:0.5:3",
  "@E F#5:0.5:3 E5:0.5:2 F#5:0.5:3 E5:0.5:2",
  "@A F#5:0.5:3 E5:0.5:2 F#5:0.5:3 E5:0.5:2",
]);

// Polovtsian Dances, the Gliding Dance of the Maidens, bars 1-3 (Belaieff 1889
// vocal score, checked against a second transcription). Harmony from the piano
// left hand; bar 4's harmony is not read, so the phrase stops at bar 3.
export const glidingDance = (): NoteEvent[] => melody([
  "@Bm7 B4:0.5:1 B4:0.5:1 F#5:1.5:5 @Bm6 E5:0.25:4 F#5:0.25:5 D5:0.5:3 C#5:0.25:2 B4:0.25:1",
  "@A C#5:0.25:2 D5:0.25:3 E5:1.5:4 E5:0.5:4 F#5:0.5:5 C#5:0.5:4 B4:0.25:3 A4:0.25:2",
  "@Bm7 F#4:0.5:1 F#4:0.5:1 B4:1.5:4 C#5:0.5:5 B4:0.5:4 A4:0.25:3 G#4:0.25:2",
]);

// Dance of the Hours, the "Con molto brio" theme, bars 1-8 (Ricordi 1910 vocal
// score, checked against Schirmer 1920): the top note of each right-hand dyad.
// Grace notes are left out.
export const hoursTheme = (): NoteEvent[] => melody([
  "@A E6:0.5:5 r:0.5 E5:0.5:1 F#5:0.5:2",
  "F#5:0.5:2 G#5:0.5:3 G#5:0.5:3 A5:0.5:4",
  "C#6:0.5:5 r:0.5 C#5:0.5:1 D5:0.5:2",
  "D5:0.5:2 D#5:0.5:3 D#5:0.5:3 E5:0.5:4",
  "@Bm7 A5:0.5:5 r:0.5 B4:0.5:1 D5:0.5:3",
  "A5:0.5:5 r:0.5 B4:0.5:1 D5:0.5:3",
  "@E7 A5:0.5:5 G#5:0.5:4 G#5:0.5:4 F#5:0.5:3",
  "F#5:0.5:3 F5:0.5:2 F#5:0.5:3 E5:0.5:1",
]);

// Piano Concerto No. 2, 2nd movement: the flute's phrase from rehearsal 17,
// handing over to the clarinet's entry (concert pitch), from the 1901 full
// score. The opening beat's rest is dropped; in the fourth bar the line follows
// the clarinet pick-up, which starts as the flute's phrase ends. Harmony from the
// piano part, over a held low E throughout.
export const concertoTheme = (): NoteEvent[] => melody([
  "@E B4:1:1 E5:1:2 E#5:1:3",
  "@C#7 E#5:2:3 @D#dim7 F#5:1:4 A5:1:5",
  "@B7 D#5:2:2 @E E5:1:3 @E#dim G#5:1:5",
  "@C#m6 C#5:2:1 @F#m7 E5:1:2 @B F#5:1:3",
  "@E G#5:1:4 G#5:1.5:4 G#5:0.5:4 F#5:0.5:3 G#5:0.5:4 G#5:0.5:4 A5:0.5:5 F#5:0.5:3 E5:0.5:2",
]);
