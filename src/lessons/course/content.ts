// Every lesson that is ready, in order. Lessons 1 and 3 to 7 are in
// stages-1-3.ts, the chords in stage-4.ts,
// the left hand in stage-5.ts, both hands in stage-6.ts, new chords and places
// in stage-7.ts, and lesson 2 here. Words follow docs/theory/STYLE.md.

import { STAGE_4 } from "./stage-4.ts";
import { STAGE_5 } from "./stage-5.ts";
import { STAGE_6 } from "./stage-6.ts";
import { STAGE_7 } from "./stage-7.ts";
import { STAGES_1_TO_3 } from "./stages-1-3.ts";
import { BUNS_CHORDS, C4, D4, E4, HOT_CROSS_BUNS, line } from "./tunes.ts";
import type { Age } from "./store.ts";
import type { Lesson } from "./types.ts";

const BUNS = {
  beats: 16,
  barLen: 4,
  targets: HOT_CROSS_BUNS,
  picture: "roll",
  alt: "Hot Cross Buns as note pills over the beats. Long notes are wide, short notes are narrow, and higher notes sit higher.",
} as const;
const STAGE_1_TUNE: readonly Lesson[] = [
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
        targets: line([[C4, 1], [D4, 1], [E4, 2], [E4, 1], [D4, 1], [C4, 2]]),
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
        text: ["Now all of it. Count four clicks, then play.", "If you miss a note, keep going."],
        warmUp: { to: 8, text: ["The first two bars.", "Press Start and count four clicks, then play."] },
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
];

export const LESSONS: readonly Lesson[] = [...STAGES_1_TO_3, ...STAGE_1_TUNE, ...STAGE_4, ...STAGE_5, ...STAGE_6, ...STAGE_7].sort((a, b) => a.n - b.n);

export const findLesson = (id: string | undefined): Lesson | undefined => LESSONS.find((l) => l.id === id);

/** The lesson as this learner gets it: under 8, some parts have extra steps. The songs, the order and the words stay the same. */
export const forAge = (lesson: Lesson, age: Age): Lesson =>
  age === "under8" ? { ...lesson, parts: lesson.parts.map((p) => (p.kind === "pace" && p.under8 ? { ...p, ...p.under8 } : p)) } : lesson;
