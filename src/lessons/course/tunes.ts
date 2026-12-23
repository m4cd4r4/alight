// The tunes the lessons are built from, and the low chords Alight plays under
// them. Every tune is in the public domain (docs/library/SOURCES.md) and every
// arrangement is original.

import type { BackingNote, Target } from "./types.ts";

export const F2 = 41;
export const G2 = 43;
export const B2 = 47;
export const C3 = 48;
export const D3 = 50;
export const E3 = 52;
export const F3 = 53;
export const G3 = 55;
export const A3 = 57;
export const B3 = 59;
export const C4 = 60;
export const D4 = 62;
export const E4 = 64;
export const F4 = 65;
export const G4 = 67;
export const A4 = 69;
export const C5 = 72;

export type LineNote = readonly [midi: number, len: number, word?: string];

/** Right hand with the thumb on Middle C: one finger a key, C to G. */
export const onMiddleC = (midi: number): number => [C4, D4, E4, F4, G4].indexOf(midi) + 1;

/** Notes in a row, each starting where the last one ends. */
export function line(notes: readonly LineNote[], finger: (midi: number) => number = onMiddleC): Target[] {
  let start = 0;
  return notes.map(([midi, len, word]) => {
    const t: Target = { start, len, notes: [midi], fingers: [finger(midi)], word };
    start += len;
    return t;
  });
}

/** The chord shapes lesson 13 teaches the left hand. */
const LOW = { C: [C3, E3, G3], F: [C3, F3, A3], G: [B2, D3, G3] } as const;

/** Low chords one after another: ["C", 4] is C held for four beats. */
export function lowChords(chords: readonly (readonly [name: keyof typeof LOW, len: number])[]): BackingNote[] {
  let start = 0;
  return chords.flatMap(([name, len]) => {
    const notes = LOW[name].map((midi) => ({ start, len, midi }));
    start += len;
    return notes;
  });
}

/** The right hand's shapes and the low note under each, as Songs plays them. */
const RIGHT = {
  C: { notes: [C4, E4, G4], fingers: [1, 3, 5], low: C3 },
  F: { notes: [C4, F4, A4], fingers: [1, 3, 5], low: F2 },
  G: { notes: [B3, D4, G4], fingers: [1, 2, 5], low: G2 },
} as const;
export type ChordName = keyof typeof RIGHT;
export type ChordRow = readonly (readonly [name: ChordName, len: number, word?: string])[];

/** Chords one after another for the learner, with the left hand's low note when `withLow`. */
export function chordRow(row: ChordRow, withLow = false): Target[] {
  let start = 0;
  return row.map(([name, len, word]) => {
    const { notes, fingers, low } = RIGHT[name];
    const t: Target = withLow
      ? { start, len, notes: [low, ...notes], fingers: [5, ...fingers], chord: name, bass: true, word }
      : { start, len, notes, fingers, chord: name, word };
    start += len;
    return t;
  });
}

/** Four bars of four beats. The penny notes are half a beat each. */
export const HOT_CROSS_BUNS: readonly Target[] = line([
  [E4, 1, "Hot"], [D4, 1, "cross"], [C4, 2, "buns,"],
  [E4, 1, "hot"], [D4, 1, "cross"], [C4, 2, "buns."],
  [C4, 0.5, "One"], [C4, 0.5, "a"], [C4, 0.5, "pen"], [C4, 0.5, "ny,"],
  [D4, 0.5, "two"], [D4, 0.5, "a"], [D4, 0.5, "pen"], [D4, 0.5, "ny,"],
  [E4, 1, "hot"], [D4, 1, "cross"], [C4, 2, "buns."],
]);
export const BUNS_CHORDS = lowChords([
  ["C", 1], ["G", 1], ["C", 2],
  ["C", 1], ["G", 1], ["C", 2],
  ["C", 2], ["G", 2],
  ["C", 1], ["G", 1], ["C", 2],
]);

/** The first phrase: four bars. */
export const AU_CLAIR: readonly Target[] = line([
  [C4, 1, "Au"], [C4, 1, "clair"], [C4, 1, "de"], [D4, 1, "la"],
  [E4, 2, "lu"], [D4, 2, "ne,"],
  [C4, 1, "mon"], [E4, 1, "a"], [D4, 1, "mi"], [D4, 1, "Pier"],
  [C4, 4, "rot."],
]);
export const AU_CLAIR_CHORDS = lowChords([["C", 4], ["C", 2], ["G", 2], ["C", 2], ["G", 2], ["C", 4]]);

/** Eight bars. */
export const LIGHTLY_ROW: readonly Target[] = line([
  [G4, 1, "Light"], [E4, 1, "ly"], [E4, 2, "row,"],
  [F4, 1, "light"], [D4, 1, "ly"], [D4, 2, "row,"],
  [C4, 1, "o'er"], [D4, 1, "the"], [E4, 1, "glas"], [F4, 1, "sy"],
  [G4, 1, "waves"], [G4, 1, "we"], [G4, 2, "go."],
  [G4, 1, "Smooth"], [E4, 1, "ly"], [E4, 2, "glide,"],
  [F4, 1, "smooth"], [D4, 1, "ly"], [D4, 2, "glide,"],
  [C4, 1, "on"], [E4, 1, "the"], [G4, 1, "si"], [G4, 1, "lent"],
  [C4, 4, "tide."],
]);
export const LIGHTLY_ROW_CHORDS = lowChords([["C", 4], ["G", 4], ["C", 4], ["C", 4], ["C", 4], ["G", 4], ["C", 4], ["C", 4]]);

/** Eight bars, in two halves of four. */
const MARY_1: readonly LineNote[] = [
  [E4, 1, "Ma"], [D4, 1, "ry"], [C4, 1, "had"], [D4, 1, "a"],
  [E4, 1, "lit"], [E4, 1, "tle"], [E4, 2, "lamb,"],
  [D4, 1, "lit"], [D4, 1, "tle"], [D4, 2, "lamb,"],
  [E4, 1, "lit"], [G4, 1, "tle"], [G4, 2, "lamb."],
];
const MARY_2: readonly LineNote[] = [
  [E4, 1, "Ma"], [D4, 1, "ry"], [C4, 1, "had"], [D4, 1, "a"],
  [E4, 1, "lit"], [E4, 1, "tle"], [E4, 1, "lamb,"], [E4, 1, "its"],
  [D4, 1, "fleece"], [D4, 1, "was"], [E4, 1, "white"], [D4, 1, "as"],
  [C4, 4, "snow."],
];
export const MARY_FIRST: readonly Target[] = line(MARY_1);
export const MARY_SECOND: readonly Target[] = line(MARY_2);
export const MARY: readonly Target[] = line([...MARY_1, ...MARY_2]);
export const MARY_CHORDS = lowChords([["C", 4], ["C", 4], ["G", 4], ["C", 4], ["C", 4], ["C", 4], ["G", 4], ["C", 4]]);

/** Ode to Joy, line 1, in its own rhythm: the last bar starts with a note and a half. */
export const ODE: readonly Target[] = line([
  [E4, 1], [E4, 1], [F4, 1], [G4, 1],
  [G4, 1], [F4, 1], [E4, 1], [D4, 1],
  [C4, 1], [C4, 1], [D4, 1], [E4, 1],
  [E4, 1.5], [D4, 0.5], [D4, 2],
]);
export const ODE_CHORDS = lowChords([["C", 4], ["G", 4], ["C", 4], ["C", 2], ["G", 2]]);

/** A tune for the app to play an octave above where it is written here, clear of the learner's chords. */
const above = (notes: readonly LineNote[]): BackingNote[] => line(notes).map((t) => ({ start: t.start, len: t.len, midi: t.notes[0] + 12 }));

/** London Bridge, eight bars, checked against the score on the song's Wikipedia page. */
const LONDON_1: readonly LineNote[] = [[G4, 1.5], [A4, 0.5], [G4, 1], [F4, 1], [E4, 1], [F4, 1], [G4, 2]];
export const LONDON_TUNE: readonly BackingNote[] = above([
  ...LONDON_1,
  [D4, 1], [E4, 1], [F4, 2], [E4, 1], [F4, 1], [G4, 2],
  ...LONDON_1,
  [D4, 2], [G4, 2], [E4, 1], [C4, 3],
]);

/** The Jingle Bells refrain, sixteen bars, checked against the notes of the score on the song's Wikipedia page. */
const JINGLE_1: readonly LineNote[] = [
  [E4, 1], [E4, 1], [E4, 2], [E4, 1], [E4, 1], [E4, 2],
  [E4, 1], [G4, 1], [C4, 1.5], [D4, 0.5], [E4, 4],
  [F4, 1], [F4, 1], [F4, 1.5], [F4, 0.5], [F4, 1], [E4, 1], [E4, 1], [E4, 0.5], [E4, 0.5],
];
export const JINGLE_TUNE: readonly BackingNote[] = above([
  ...JINGLE_1,
  [E4, 1], [D4, 1], [D4, 1], [E4, 1], [D4, 2], [G4, 2],
  ...JINGLE_1,
  [G4, 1], [G4, 1], [F4, 1], [D4, 1], [C4, 4],
]);

/** Row, Row, Row Your Boat in 6/8, two beats to the bar, an octave above the learner's chord: [midi, thirds of a beat]. */
const ROW_NOTES: readonly (readonly [number, number])[] = [
  [72, 3], [72, 3],
  [72, 2], [74, 1], [76, 3],
  [76, 2], [74, 1], [76, 2], [77, 1],
  [79, 6],
  [84, 1], [84, 1], [84, 1], [79, 1], [79, 1], [79, 1],
  [76, 1], [76, 1], [76, 1], [72, 1], [72, 1], [72, 1],
  [79, 2], [77, 1], [76, 2], [74, 1],
  [72, 6],
];
export const ROW_TUNE: readonly BackingNote[] = (() => {
  let thirds = 0;
  return ROW_NOTES.map(([midi, len]) => {
    const n = { start: thirds / 3, len: len / 3, midi };
    thirds += len;
    return n;
  });
})();

/** Black keys only, so any black key fits over it: F♯ and C♯ low down, held and rocked. */
export const BLACK_KEY_BACKING: readonly BackingNote[] = Array.from({ length: 8 }, (_, bar) => {
  const root = [42, 42, 39, 39, 42, 42, 37, 42][bar];
  const start = bar * 4;
  return [
    { start, len: 4, midi: root },
    { start: start + 1, len: 1, midi: root === 37 ? 44 : root + 7 },
    { start: start + 2, len: 1, midi: 54 },
    { start: start + 3, len: 1, midi: root === 37 ? 44 : root + 7 },
  ];
}).flat();
/** The black keys from Middle C up to the next C, and the five below. */
export const BLACK_KEYS: readonly number[] = [49, 51, 54, 56, 58, 61, 63, 66, 68, 70];
