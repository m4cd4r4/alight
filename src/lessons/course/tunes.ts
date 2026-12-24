// The tunes the lessons are built from, and the low chords Alight plays under
// them. Every tune is in the public domain (docs/library/SOURCES.md) and every
// arrangement is original.

import { minuetTheme } from "../../data/tune-figures.ts";
import { midiOf } from "../../theory/kit/keys-model.ts";
import type { BackingNote, Target } from "./types.ts";

export const C2 = 36;
export const E2 = 40;
export const F2 = 41;
export const G2 = 43;
export const A2 = 45;
export const B2 = 47;
export const C3 = 48;
export const D3 = 50;
export const E3 = 52;
export const F3 = 53;
export const F_SHARP_3 = 54;
export const G3 = 55;
export const G_SHARP_3 = 56;
export const A3 = 57;
export const B3 = 59;
export const C4 = 60;
export const D4 = 62;
export const E4 = 64;
export const F4 = 65;
export const F_SHARP_4 = 66;
export const G4 = 67;
export const A4 = 69;
export const B4 = 71;
export const C5 = 72;
export const D5 = 74;
export const E5 = 76;
export const F_SHARP_5 = 78;
export const G5 = 79;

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

/** Left hand with the pinky on the C below Middle C: one finger a key, C to G. */
export const onLowC = (midi: number): number => 6 - onMiddleC(midi + 12);

/** A right-hand tune from Middle C, moved to the left hand: an octave down, the fingers mirrored. */
export const toLeft = (tune: readonly Target[]): Target[] =>
  tune.map((t) => ({ ...t, notes: t.notes.map((m) => m - 12), fingers: t.notes.map((m) => onLowC(m - 12)), left: t.notes.length }));

/**
 * The left hand's chord shapes, and their fingers: C, F and G from lesson 13, A minor
 * from 20, E from 21. Each is a key or two from the last, so the hand stays in place.
 */
const LOW = { C: [C3, E3, G3], F: [C3, F3, A3], G: [B2, D3, G3], Am: [C3, E3, A3], E: [B2, E3, G_SHARP_3] } as const;
const LOW_FINGERS = { C: [5, 3, 1], F: [5, 2, 1], G: [5, 3, 1], Am: [5, 3, 1], E: [5, 2, 1] } as const;
/** The low root of each. */
const ROOT = { C: C2, F: F2, G: G2, Am: A2, E: E2 } as const;
/** The chords the left hand knows. */
export type LowChord = keyof typeof LOW;

/** Low chords one after another: ["C", 4] is C held for four beats. */
export function lowChords(chords: ChordRow<LowChord>): BackingNote[] {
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
/** The chords the right hand knows. */
export type ChordName = keyof typeof RIGHT;
export type ChordRow<N extends LowChord = ChordName> = readonly (readonly [name: N, len: number, word?: string])[];

/** One chord a bar, or two. */
export const bars = <N extends LowChord>(names: readonly N[], len = 4): ChordRow<N> => names.map((n) => [n, len] as const);

/** The right hand's chords, for the app to play over a left-hand tune. */
export function highChords(row: ChordRow): BackingNote[] {
  return chordRow(row).flatMap((t) => t.notes.map((midi) => ({ start: t.start, len: t.len, midi })));
}

/** Chords one after another for the learner's left hand. */
export function leftChordRow(row: ChordRow<LowChord>): Target[] {
  let start = 0;
  return row.map(([name, len, word]) => {
    const t: Target = { start, len, notes: LOW[name], fingers: LOW_FINGERS[name], chord: name, left: 3, word };
    start += len;
    return t;
  });
}

/** Chords one after another for the left hand, a note a beat: low, middle, top, middle. The first note carries the name. */
export function broken(row: ChordRow<LowChord>): Target[] {
  return leftChordRow(row).flatMap((t) =>
    Array.from({ length: t.len }, (_, i): Target => {
      const n = [0, 1, 2, 1][i % 4];
      return { start: t.start + i, len: 1, notes: [t.notes[n]], fingers: [t.fingers[n]], left: 1, ...(i === 0 ? { chord: t.chord } : {}) };
    }),
  );
}

/**
 * A right-hand tune and a left-hand part as one row of targets: one wherever either
 * hand starts a note, lasting until the next, with each note's own length kept.
 */
export function together(tune: readonly Target[], under: readonly Target[]): Target[] {
  const starts = [...new Set([...tune, ...under].map((t) => t.start))].sort((a, b) => a - b);
  const end = Math.max(...[...tune, ...under].map((t) => t.start + t.len));
  return starts.map((start, i) => {
    const l = under.find((t) => t.start === start);
    const r = tune.find((t) => t.start === start);
    const hands = [l, r].filter((t) => t !== undefined);
    return {
      start,
      len: (starts[i + 1] ?? end) - start,
      notes: hands.flatMap((t) => t.notes),
      fingers: hands.flatMap((t) => t.fingers),
      lens: hands.flatMap((t) => t.notes.map(() => t.len)),
      left: l?.notes.length ?? 0,
      chord: l?.chord,
      word: r?.word ?? l?.word,
    };
  });
}

/** The targets from one beat to another, as a part of their own. */
export const part = (targets: readonly Target[], from: number, to: number): Target[] =>
  targets.filter((t) => t.start >= from && t.start < to).map((t) => ({ ...t, start: t.start - from }));

/** Lines one after another. */
export const inTurn = (...lines: readonly (readonly Target[])[]): Target[] => {
  let from = 0;
  return lines.flatMap((l) => {
    const moved = l.map((t) => ({ ...t, start: t.start + from }));
    from += Math.max(...l.map((t) => t.start + t.len));
    return moved;
  });
};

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
const BUNS_ROW: ChordRow = [
  ["C", 1], ["G", 1], ["C", 2],
  ["C", 1], ["G", 1], ["C", 2],
  ["C", 2], ["G", 2],
  ["C", 1], ["G", 1], ["C", 2],
];
export const BUNS_CHORDS = lowChords(BUNS_ROW);
/** The same tune for the left hand, and the chords over it. */
export const BUNS_LEFT: readonly Target[] = toLeft(HOT_CROSS_BUNS);
export const BUNS_HIGH = highChords(BUNS_ROW);

/** The first phrase: four bars. */
export const AU_CLAIR: readonly Target[] = line([
  [C4, 1, "Au"], [C4, 1, "clair"], [C4, 1, "de"], [D4, 1, "la"],
  [E4, 2, "lu"], [D4, 2, "ne,"],
  [C4, 1, "mon"], [E4, 1, "a"], [D4, 1, "mi"], [D4, 1, "Pier"],
  [C4, 4, "rot."],
]);
export const AU_CLAIR_CHORDS = lowChords([["C", 4], ["C", 2], ["G", 2], ["C", 2], ["G", 2], ["C", 4]]);

/** The chords between the learner's low C and the tune: E and G, then G and B where the tune is on D. */
export const AU_CLAIR_BETWEEN: readonly BackingNote[] = (
  [[0, 4, E3, G3], [4, 2, E3, G3], [6, 2, G3, B3], [8, 2, E3, G3], [10, 2, G3, B3], [12, 4, E3, G3]] as const
).flatMap(([start, len, ...notes]) => notes.map((midi) => ({ start, len, midi })));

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

/** A tune from C moved to G: every note a fifth higher, on the same fingers. */
export const fromG = (tune: readonly Target[]): Target[] => tune.map((t) => ({ ...t, notes: t.notes.map((m) => m + 7) }));
/** The chords from C, then from G, for the tune played from each place in turn. The D chord is new, and only Alight plays it. */
export const MARY_TWICE: readonly BackingNote[] = [
  ...MARY_CHORDS,
  ...["G", "G", "D", "G", "G", "G", "D", "G"].flatMap((name, bar) =>
    (name === "G" ? [B2, D3, G3] : [A2, D3, F_SHARP_3]).map((midi) => ({ start: 32 + bar * 4, len: 4, midi })),
  ),
];

/** Ode to Joy, line 1, in its own rhythm: the last bar starts with a note and a half. */
const ODE_THREE_BARS: readonly LineNote[] = [
  [E4, 1], [E4, 1], [F4, 1], [G4, 1],
  [G4, 1], [F4, 1], [E4, 1], [D4, 1],
  [C4, 1], [C4, 1], [D4, 1], [E4, 1],
];
export const ODE: readonly Target[] = line([...ODE_THREE_BARS, [E4, 1.5], [D4, 0.5], [D4, 2]]);
/** Line 2: the same three bars, then home to C. */
export const ODE_SECOND: readonly Target[] = line([...ODE_THREE_BARS, [D4, 1.5], [C4, 0.5], [C4, 2]]);
export const ODE_BOTH: readonly Target[] = inTurn(ODE, ODE_SECOND);
/** Line 3, where the right thumb goes down to G on the last note. */
export const ODE_THIRD: readonly Target[] = line([
  [D4, 1], [D4, 1], [E4, 1], [C4, 1],
  [D4, 1], [E4, 0.5], [F4, 0.5], [E4, 1], [C4, 1],
  [D4, 1], [E4, 0.5], [F4, 0.5], [E4, 1], [D4, 1],
  [C4, 1], [D4, 1], [G3, 2],
], (midi) => (midi === G3 ? 1 : onMiddleC(midi)));
/** The chords Songs has under each line (src/data/melodies.ts). Line 4 is line 2 again. */
export const ODE_ROW_1: ChordRow<LowChord> = [["C", 4], ["Am", 2], ["C", 2], ["C", 2], ["G", 2], ["C", 2], ["G", 2]];
export const ODE_ROW_2: ChordRow<LowChord> = [["C", 4], ["Am", 2], ["C", 2], ["C", 2], ["G", 2], ["G", 2], ["C", 2]];
export const ODE_ROW_3: ChordRow<LowChord> = [["G", 2], ["C", 2], ["G", 2], ["C", 2], ["G", 2], ["E", 2], ["Am", 2], ["G", 2]];
/** A low root for the app to play under each chord. Without it, C, E and A under a G sound like C, not A minor. */
export const lowRoots = (row: ChordRow<LowChord>): BackingNote[] => {
  let start = 0;
  return row.map(([name, len]) => {
    const n = { start, len, midi: ROOT[name] };
    start += len;
    return n;
  });
};
/** A high part over both lines, two notes to a bar. */
export const ODE_OVER: readonly BackingNote[] = [72, 79, 74, 71, 72, 76, 71, 74, 72, 79, 74, 71, 72, 76, 79, 72].map((midi, i) => ({ start: i * 2, len: 2, midi }));
export const ODE_CHORDS = lowChords([["C", 4], ["G", 4], ["C", 4], ["C", 2], ["G", 2]]);

/** A tune for the app to play an octave above where it is written here, clear of the learner's chords. */
const above = (notes: readonly LineNote[]): BackingNote[] => line(notes).map((t) => ({ start: t.start, len: t.len, midi: t.notes[0] + 12 }));

/** London Bridge, eight bars, checked against the score on the song's Wikipedia page. */
const LONDON_1: readonly LineNote[] = [
  [G4, 1.5, "Lon"], [A4, 0.5, "don"], [G4, 1, "Bridge"], [F4, 1, "is"],
  [E4, 1, "fall"], [F4, 1, "ing"], [G4, 2, "down,"],
];
/** Bars 1 to 6, with the thumb on D. */
const LONDON_ON_D: readonly LineNote[] = [
  ...LONDON_1,
  [D4, 1, "fall"], [E4, 1, "ing"], [F4, 2, "down,"],
  [E4, 1, "fall"], [F4, 1, "ing"], [G4, 2, "down."],
  ...LONDON_1,
];
/** Bars 7 and 8, with the thumb back on Middle C. */
const LONDON_END: readonly LineNote[] = [[D4, 2, "my"], [G4, 2, "fair"], [E4, 1, "la"], [C4, 3, "dy."]];
export const LONDON_TUNE: readonly BackingNote[] = above([...LONDON_ON_D, ...LONDON_END]);
const onD = (midi: number): number => [D4, E4, F4, G4, A4].indexOf(midi) + 1;
/** The same tune for the learner's right hand. */
export const LONDON_MELODY: readonly Target[] = inTurn(line(LONDON_ON_D, onD), line(LONDON_END));
/** A high part over it, two notes to a bar. */
export const LONDON_HIGH: readonly BackingNote[] = [76, 79, 84, 79, 71, 74, 72, 76, 76, 79, 84, 79, 71, 74, 79, 72].map((midi, i) => ({ start: i * 2, len: 2, midi }));

/** The same tune where it is written, over the left hand's chords. */
export const LONDON_OVER_LEFT: readonly BackingNote[] = LONDON_TUNE.map((n) => ({ ...n, midi: n.midi - 12 }));

/** The Jingle Bells refrain, sixteen bars, checked against the notes of the score on the song's Wikipedia page. */
const JINGLE_1: readonly LineNote[] = [
  [E4, 1], [E4, 1], [E4, 2], [E4, 1], [E4, 1], [E4, 2],
  [E4, 1], [G4, 1], [C4, 1.5], [D4, 0.5], [E4, 4],
  [F4, 1], [F4, 1], [F4, 1.5], [F4, 0.5], [F4, 1], [E4, 1], [E4, 1], [E4, 0.5], [E4, 0.5],
];
const JINGLE_NOTES: readonly LineNote[] = [
  ...JINGLE_1,
  [E4, 1], [D4, 1], [D4, 1], [E4, 1], [D4, 2], [G4, 2],
  ...JINGLE_1,
  [G4, 1], [G4, 1], [F4, 1], [D4, 1], [C4, 4],
];
export const JINGLE_TUNE: readonly BackingNote[] = above(JINGLE_NOTES);
/** The same tune for the learner's right hand. */
export const JINGLE_MELODY: readonly Target[] = line(JINGLE_NOTES);

/** The words of London Bridge, a chord a bar. */
export const LONDON: ChordRow = [
  ["C", 4, "London Bridge is"],
  ["C", 4, "falling down,"],
  ["G", 4, "falling down,"],
  ["C", 4, "falling down."],
  ["C", 4, "London Bridge is"],
  ["C", 4, "falling down,"],
  ["G", 4, "my fair"],
  ["C", 4, "lady."],
];

/** The words of the Jingle Bells refrain, a chord a bar. */
export const JINGLE: ChordRow = [
  ["C", 4, "Jingle bells,"],
  ["C", 4, "jingle bells,"],
  ["C", 4, "jingle all the"],
  ["C", 4, "way."],
  ["F", 4, "Oh what fun it"],
  ["C", 4, "is to ride in a"],
  ["C", 4, "one-horse open"],
  ["G", 4, "sleigh, hey,"],
  ["C", 4, "jingle bells,"],
  ["C", 4, "jingle bells,"],
  ["C", 4, "jingle all the"],
  ["C", 4, "way."],
  ["F", 4, "Oh what fun it"],
  ["C", 4, "is to ride in a"],
  ["G", 4, "one-horse open"],
  ["C", 4, "sleigh."],
];

/** Sleigh bells over the refrain: two notes of the chord in turn, one on each beat. */
const BELLS = { C: [79, 84], F: [81, 84], G: [79, 83] } as const;
export const JINGLE_BELLS: readonly BackingNote[] = JINGLE.flatMap(([name], bar) => [0, 1, 2, 3].map((beat) => ({ start: bar * 4 + beat, len: 1, midi: BELLS[name][beat % 2] })));

/**
 * Twinkle, Twinkle, Little Star: the notes and the chords Songs plays
 * (src/data/melodies.ts). In line 1 the ring finger has G and the pinky A, then
 * the hand moves back over C to G.
 */
const reachingToA = (midi: number): number => (midi === G4 ? 4 : midi === A4 ? 5 : onMiddleC(midi));
export const TWINKLE_1: readonly Target[] = line([
  [C4, 1, "Twin"], [C4, 1, "kle,"], [G4, 1, "twin"], [G4, 1, "kle,"],
  [A4, 1, "lit"], [A4, 1, "tle"], [G4, 2, "star,"],
  [F4, 1, "how"], [F4, 1, "I"], [E4, 1, "won"], [E4, 1, "der"],
  [D4, 1, "what"], [D4, 1, "you"], [C4, 2, "are."],
], reachingToA);
export const TWINKLE_2: readonly Target[] = line([
  [G4, 1, "Up"], [G4, 1, "a"], [F4, 1, "bove"], [F4, 1, "the"],
  [E4, 1, "world"], [E4, 1, "so"], [D4, 2, "high,"],
  [G4, 1, "like"], [G4, 1, "a"], [F4, 1, "dia"], [F4, 1, "mond"],
  [E4, 1, "in"], [E4, 1, "the"], [D4, 2, "sky."],
]);
export const TWINKLE: readonly Target[] = inTurn(TWINKLE_1, TWINKLE_2, TWINKLE_1);
export const TWINKLE_ROW_1: ChordRow = [["C", 4], ["F", 2], ["C", 2], ["G", 2], ["C", 2], ["G", 2], ["C", 2]];
export const TWINKLE_ROW_2: ChordRow = bars(["C", "G", "C", "G", "C", "G", "C", "G"], 2);
export const TWINKLE_ROW: ChordRow = [...TWINKLE_ROW_1, ...TWINKLE_ROW_2, ...TWINKLE_ROW_1];
/** A high part over line 1, one note to a chord. */
export const TWINKLE_OVER: readonly BackingNote[] = [76, 79, 81, 79, 74, 76, 71, 72].map((midi, i) => ({ start: i * 2, len: 2, midi }));

/** Every note twice as long, so a broken chord has a beat for each of its notes. */
export const slowTwinkle = <T extends { start: number; len: number }>(notes: readonly T[]): T[] => notes.map((n) => ({ ...n, start: n.start * 2, len: n.len * 2 }));
export const TWINKLE_SLOW: readonly Target[] = slowTwinkle(TWINKLE_1);

/** Minuet in G, bars 1 to 8, three beats to a bar: the notes and fingers Songs plays. */
export const MINUET: readonly Target[] = (() => {
  let start = 0;
  return minuetTheme().map(({ struck, beats }) => {
    const t: Target = { start, len: beats, notes: struck.map((n) => midiOf(n.note)), fingers: struck.map((n) => n.finger) };
    start += beats;
    return t;
  });
})();
/** A low note under each bar, from the song's chords. */
export const MINUET_LOW: readonly BackingNote[] = (
  [[0, 3, G2], [3, 3, B2], [6, 3, C3], [9, 3, B2], [12, 3, A2], [15, 3, G2], [18, 1, D3], [19, 2, G2], [21, 3, D3]] as const
).map(([start, len, midi]) => ({ start, len, midi }));

/** Four chords going round, a bar each. */
export const ROUND: ChordRow<LowChord> = bars(["C", "Am", "F", "G"]);
/** The white keys from Middle C to the next C. */
export const WHITE_KEYS: readonly number[] = [C4, D4, E4, F4, G4, A4, B4, C5];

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
