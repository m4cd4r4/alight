// The whole course as the Lessons home lists it: 18 lessons in 6 stages
// (docs/lessons/PROJECT-PLAN.md, Lesson map). A lesson is open once content.ts
// has it; until then its row says so.

export interface MapLesson {
  n: number;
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
      { n: 1, title: "Find any C", skill: "The black keys show you where you are." },
      { n: 2, title: "Hot Cross Buns", skill: "Three fingers on a steady beat." },
      { n: 3, title: "Au Clair de la Lune", skill: "Long notes and short notes." },
    ],
  },
  {
    n: 2,
    title: "Right-hand tunes",
    lessons: [
      { n: 4, title: "Lightly Row", skill: "Five fingers, C to G." },
      { n: 5, title: "Mary Had a Little Lamb", skill: "Hear a phrase and play it back." },
    ],
  },
  {
    n: 3,
    title: "Reading",
    lessons: [
      { n: 6, title: "The staff", skill: "Two notes to know by sight, C and G." },
      { n: 7, title: "Ode to Joy", skill: "Same, step or skip." },
    ],
  },
  {
    n: 4,
    title: "Chords",
    lessons: [
      { n: 8, title: "The C chord", skill: "Three keys pressed together." },
      { n: 9, title: "London Bridge", skill: "From C to G and back." },
      { n: 10, title: "Jingle Bells", skill: "A third chord, F." },
      { n: 11, title: "Chord names", skill: "Play a song from its chord names." },
    ],
  },
  {
    n: 5,
    title: "Left hand",
    lessons: [
      { n: 12, title: "Left-hand tune", skill: "Five fingers of the left hand." },
      { n: 13, title: "Left-hand chords", skill: "C, F and G, lower down." },
    ],
  },
  {
    n: 6,
    title: "Both hands",
    lessons: [
      { n: 14, title: "A tune over one note", skill: "The left hand holds, the right hand plays." },
      { n: 15, title: "Change on beat 1", skill: "A new chord at the start of a bar." },
      { n: 16, title: "Three chords under a tune", skill: "C, F and G with the right hand on top." },
      { n: 17, title: "Broken chords", skill: "A chord played one note at a time." },
      { n: 18, title: "A whole song", skill: "Twinkle Twinkle, from chord names." },
    ],
  },
];

export const MAP_LESSONS: readonly MapLesson[] = STAGES.flatMap((s) => s.lessons);
