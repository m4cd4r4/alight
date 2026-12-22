// The two trial lessons: 2 (Hot Cross Buns) and 8 (the C chord) of the map in
// docs/lessons/PROJECT-PLAN.md. Words follow docs/theory/STYLE.md. Both tunes are in
// the public domain (docs/library/SOURCES.md); every arrangement here is original.

import type { BackingNote, Target, TrialLesson } from "./types.ts";

const B2 = 47;
const C3 = 48;
const D3 = 50;
const E3 = 52;
const G3 = 55;
const C4 = 60;
const D4 = 62;
const E4 = 64;
const G4 = 67;

/** Notes in a row, each starting where the last one ends. */
function line(
  notes: readonly (readonly [midi: number, len: number, word?: string])[],
  finger: (midi: number) => number,
): Target[] {
  let start = 0;
  return notes.map(([midi, len, word]) => {
    const t: Target = { start, len, notes: [midi], fingers: [finger(midi)], word };
    start += len;
    return t;
  });
}
const threeFingers = (midi: number) => (midi === C4 ? 1 : midi === D4 ? 2 : 3);

/** The whole tune: four bars of four beats. The penny notes are half a beat each. */
export const HOT_CROSS_BUNS: readonly Target[] = line(
  [
    [E4, 1, "Hot"], [D4, 1, "cross"], [C4, 2, "buns,"],
    [E4, 1, "hot"], [D4, 1, "cross"], [C4, 2, "buns."],
    [C4, 0.5, "One"], [C4, 0.5, "a"], [C4, 0.5, "pen"], [C4, 0.5, "ny,"],
    [D4, 0.5, "two"], [D4, 0.5, "a"], [D4, 0.5, "pen"], [D4, 0.5, "ny,"],
    [E4, 1, "hot"], [D4, 1, "cross"], [C4, 2, "buns."],
  ],
  threeFingers,
);

const together = (start: number, len: number, midis: readonly number[]): BackingNote[] =>
  midis.map((midi) => ({ start, len, midi }));
const C_LOW = [C3, E3, G3];
const G_LOW = [B2, D3, G3];

/** Low chords under the tune, C and G. */
export const BUNS_CHORDS: readonly BackingNote[] = [0, 4, 12]
  .flatMap((bar) => [...together(bar, 1, C_LOW), ...together(bar + 1, 1, G_LOW), ...together(bar + 2, 2, C_LOW)])
  .concat(together(8, 2, C_LOW), together(10, 2, G_LOW))
  .sort((a, b) => a.start - b.start);

const chordAt = (start: number, len: number, word?: string): Target => ({
  start,
  len,
  notes: [C4, E4, G4],
  fingers: [1, 3, 5],
  word,
});
const one = (start: number, midi: number, finger: number, len = 1): Target => ({ start, len, notes: [midi], fingers: [finger] });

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

const ROW_WORDS = [
  "Row, row,",
  "row your boat",
  "gently down the",
  "stream.",
  "Merrily, merrily,",
  "merrily, merrily,",
  "life is but a",
  "dream.",
];

const BUNS = {
  beats: 16,
  barLen: 4,
  targets: HOT_CROSS_BUNS,
  picture: "roll",
  alt: "Hot Cross Buns as note pills over the beats. Long notes are wide, short notes are narrow, and higher notes sit higher.",
} as const;
const FOUR_CHORDS: readonly Target[] = [0, 4, 8, 12].map((b) => chordAt(b, 4));

export const TRIAL_LESSONS: readonly TrialLesson[] = [
  {
    id: "hot-cross-buns",
    n: 2,
    title: "Hot Cross Buns",
    lead: "Three fingers, one steady beat, a whole tune.",
    keysHint: "On a computer keyboard, Q, W and E play C, D and E.",
    ability: "You can play Hot Cross Buns on a steady beat.",
    theory: { section: "rhythm.long-short", label: "Long and short notes, in Theory" },
    parts: [
      {
        ...BUNS,
        id: "hear",
        label: "Hear it",
        kind: "hear",
        bpm: 84,
        foot: "words",
        heading: "Listen to the tune",
        text: ["Press Play and listen.", "Wide notes are long. Narrow notes are short."],
      },
      {
        id: "find",
        label: "Find the keys",
        kind: "pace",
        passes: ["lit"],
        beats: 8,
        barLen: 4,
        picture: "keys",
        heading: "Three keys, three fingers",
        text: ["Put your right thumb on Middle C.", "Rest the next two fingers on D and E.", "Press each lit key."],
        alt: "A keyboard with Middle C, D and E marked for fingers 1, 2 and 3 of the right hand.",
        targets: line([[C4, 1], [D4, 1], [E4, 2], [E4, 1], [D4, 1], [C4, 2]], threeFingers),
      },
      {
        ...BUNS,
        id: "pace",
        label: "At my pace",
        kind: "pace",
        passes: ["lit"],
        foot: "words",
        heading: "Play it at your pace",
        text: ["Press the lit key.", "Alight waits for every note."],
      },
      {
        ...BUNS,
        id: "beat",
        label: "With the beat",
        kind: "beat",
        bpm: 72,
        help: "lit",
        foot: "count",
        heading: "Play it with the beat",
        text: ["Press Start and count four clicks.", "Then play. If you miss a note, keep going."],
      },
      {
        ...BUNS,
        id: "no-light",
        label: "No light",
        kind: "pace",
        passes: ["first", "none"],
        foot: "words",
        heading: "Play it with less light",
        text: ["Now only the first note of each bar lights up."],
        passText: [
          ["Now only the first note of each bar lights up."],
          ["No lights this time.", "Higher notes sit higher in the picture."],
        ],
      },
      {
        ...BUNS,
        id: "use",
        label: "Use it",
        kind: "beat",
        bpm: 72,
        help: "none",
        foot: "words",
        backing: BUNS_CHORDS,
        heading: "Play it with chords",
        text: ["You play the tune. Alight plays the chords.", "Press Start and count four clicks."],
      },
    ],
  },
  {
    id: "the-c-chord",
    n: 8,
    title: "The C chord",
    lead: "Three keys pressed together, under a tune you know.",
    keysHint: "On a computer keyboard, hold Q, E and T together.",
    ability: "You can play the C chord in time with a tune.",
    theory: { section: "chords.what", label: "What a chord is, in Theory" },
    parts: [
      {
        id: "hear",
        label: "Hear it",
        kind: "hear",
        bpm: 84,
        beats: 8,
        barLen: 4,
        picture: "roll",
        foot: "count",
        heading: "One by one, then together",
        text: ["Press Play and listen.", "Three notes together make a chord. This one is called C."],
        alt: "C, E and G one after the other, then stacked and played together for four beats.",
        targets: [one(0, C4, 1), one(1, E4, 3), one(2, G4, 5, 2), chordAt(4, 4)],
      },
      {
        id: "find",
        label: "Find the keys",
        kind: "pace",
        passes: ["lit"],
        beats: 8,
        barLen: 4,
        picture: "keys",
        heading: "Press one, skip one",
        text: ["Put your thumb on Middle C.", "Middle finger on E. Pinky on G.", "Press the lit keys. Hold them down together."],
        alt: "A keyboard with Middle C, E and G marked for fingers 1, 3 and 5 of the right hand.",
        targets: [
          one(0, C4, 1),
          one(1, E4, 3),
          one(2, G4, 5),
          { start: 3, len: 1, notes: [C4, E4], fingers: [1, 3] },
          { start: 4, len: 1, notes: [E4, G4], fingers: [3, 5] },
          chordAt(5, 3),
        ],
      },
      {
        id: "pace",
        label: "At my pace",
        kind: "pace",
        passes: ["lit"],
        beats: 16,
        barLen: 4,
        picture: "roll",
        foot: "count",
        heading: "Play the chord four times",
        text: ["Press C, E and G together.", "Lift your hand, then play them again."],
        alt: "The C chord four times, once in each bar, as three stacked notes.",
        targets: FOUR_CHORDS,
      },
      {
        id: "beat",
        label: "With the beat",
        kind: "beat",
        bpm: 80,
        help: "lit",
        beats: 16,
        barLen: 4,
        picture: "roll",
        foot: "count",
        heading: "Play it on count 1",
        text: ["Press Start and count four clicks.", "Play on 1. Hold while you count 2, 3, 4."],
        alt: "The C chord on the first beat of each of four bars, held for four beats.",
        targets: FOUR_CHORDS,
      },
      {
        id: "no-light",
        label: "No light",
        kind: "pace",
        passes: ["none"],
        beats: 16,
        barLen: 4,
        picture: "staff",
        heading: "Read it from the staff",
        text: ["No lights this time. Play the chord with the ring.", "Rest your hand in your lap between chords."],
        alt: "The C chord four times on the top staff: C below the staff, E on the bottom line, G on the next line.",
        targets: FOUR_CHORDS,
      },
      {
        id: "use",
        label: "Use it",
        kind: "beat",
        bpm: 66,
        help: "none",
        beats: 16,
        barLen: 2,
        picture: "roll",
        foot: "words",
        chordName: "C",
        backing: ROW_TUNE,
        heading: "Row, Row, Row Your Boat",
        text: ["Alight plays the tune. You play the chord.", "Press it on the first beat of every bar."],
        alt: "The words of Row, Row, Row Your Boat over eight bars, with a C chord at the start of each.",
        targets: ROW_WORDS.map((w, i) => chordAt(i * 2, 2, w)),
      },
    ],
  },
];

export const findTrial = (id: string | undefined): TrialLesson | undefined => TRIAL_LESSONS.find((l) => l.id === id);
