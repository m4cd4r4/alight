// The whole course as the Lessons home lists it: 24 lessons in 7 stages
// (docs/lessons/PROJECT-PLAN.md, Lesson map). A lesson is open once content.ts
// has it; until then its row says so.

export interface MapLesson {
  n: number;
  id: string;
  /** The Theory section that explains it. */
  theory: string;
  title: string;
  /** The one new thing in it. */
  skill: string;
}

export interface Stage {
  n: number;
  title: string;
  lessons: readonly MapLesson[];
}

export const STAGES: readonly Stage[] = [
  {
    n: 1,
    title: "Keys and beat",
    lessons: [
      { n: 1, id: "find-any-c", theory: "keyboard.black-keys", title: "Find any C", skill: "The black keys show you where you are." },
      { n: 2, id: "hot-cross-buns", theory: "rhythm.long-short", title: "Hot Cross Buns", skill: "Three fingers on a steady beat." },
      { n: 3, id: "au-clair-de-la-lune", theory: "rhythm.lengths", title: "Au Clair de la Lune", skill: "Long notes and short notes." },
    ],
  },
  {
    n: 2,
    title: "Right-hand tunes",
    lessons: [
      { n: 4, id: "lightly-row", theory: "fingers.right-hand", title: "Lightly Row", skill: "Five fingers, C to G." },
      { n: 5, id: "mary-had-a-little-lamb", theory: "keyboard.high-low", title: "Mary Had a Little Lamb", skill: "Hear a phrase and play it back." },
    ],
  },
  {
    n: 3,
    title: "Reading",
    lessons: [
      { n: 6, id: "the-staff", theory: "staff.landmarks", title: "The staff", skill: "Two notes to know by sight, C and G." },
      { n: 7, id: "ode-to-joy", theory: "staff.steps", title: "Ode to Joy", skill: "Same, step or skip." },
    ],
  },
  {
    n: 4,
    title: "Chords",
    lessons: [
      { n: 8, id: "the-c-chord", theory: "chords.what", title: "The C chord", skill: "Three keys pressed together." },
      { n: 9, id: "london-bridge", theory: "chords.same-notes", title: "London Bridge", skill: "From C to G and back." },
      { n: 10, id: "jingle-bells", theory: "chords.song", title: "Jingle Bells", skill: "A third chord, F." },
      { n: 11, id: "chord-names", theory: "chords.two-hands", title: "Chord names", skill: "Play a song from its chord names." },
    ],
  },
  {
    n: 5,
    title: "Left hand",
    lessons: [
      { n: 12, id: "left-hand-tune", theory: "fingers.left-hand", title: "Left-hand tune", skill: "Five fingers of the left hand." },
      { n: 13, id: "left-hand-chords", theory: "chords.same-notes", title: "Left-hand chords", skill: "C, F and G, lower down." },
    ],
  },
  {
    n: 6,
    title: "Both hands",
    lessons: [
      { n: 14, id: "tune-over-one-note", theory: "fingers.both-hands", title: "A tune over one note", skill: "The left hand holds, the right hand plays." },
      { n: 15, id: "change-on-beat-1", theory: "rhythm.counting", title: "Change on beat 1", skill: "A new chord at the start of a bar." },
      { n: 16, id: "three-chords-under-a-tune", theory: "chords.song", title: "Three chords under a tune", skill: "C, F and G with the right hand on top." },
      { n: 17, id: "broken-chords", theory: "chords.broken", title: "Broken chords", skill: "A chord played one note at a time." },
      { n: 18, id: "a-whole-song", theory: "chords.names", title: "A whole song", skill: "Twinkle Twinkle, from chord names." },
    ],
  },
  {
    n: 7,
    title: "New chords, new places",
    lessons: [
      { n: 19, id: "dotted-notes", theory: "rhythm.dotted", title: "Dotted notes", skill: "A beat and a half, then a half." },
      { n: 20, id: "a-minor", theory: "chords.major-minor", title: "A minor", skill: "A minor chord, one key away from C." },
      { n: 21, id: "a-black-key-in-a-chord", theory: "keyboard.sharps-flats", title: "A black key in a chord", skill: "The E chord, with G♯ in it." },
      { n: 22, id: "g-position", theory: "fingers.moving", title: "G position", skill: "The same tune from a new place." },
      { n: 23, id: "count-in-three", theory: "rhythm.counting", title: "Count in three", skill: "Three beats in every bar." },
      { n: 24, id: "your-own-tune", theory: "chords.white-keys", title: "Your own tune", skill: "Make up a tune over four chords." },
    ],
  },
];

export const MAP_LESSONS: readonly MapLesson[] = STAGES.flatMap((s) => s.lessons);

/** The lessons that use a Theory section, in course order. */
export const lessonsFor = (section: string): readonly MapLesson[] => MAP_LESSONS.filter((m) => m.theory === section);
