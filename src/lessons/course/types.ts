// The lesson format (docs/lessons/PROJECT-PLAN.md): one lesson is
// six parts, and a part is one of four kinds. "hear" plays the notes to the
// learner; "pace" waits for each target; "beat" keeps going and judges timing;
// "free" plays under the learner and judges nothing.

/** How much light the keys give: every target, the first of each bar, or none. */
export type Help = "lit" | "first" | "none";

/** One note or chord to play. Times are in beats from the start of the part. */
export interface Target {
  start: number;
  len: number;
  /** Midi numbers, low to high. More than one is a chord. */
  notes: readonly number[];
  /** Finger for each note. */
  fingers: readonly number[];
  /** The chord's name. */
  chord?: string;
  /** The first note is the left hand's low note. The same letter counts in any octave under the right hand. */
  bass?: boolean;
  /** How many of the notes, from the lowest, are the left hand's. None when left out, one with `bass`. */
  left?: number;
  /** How long each note is held, where one hand holds while the other goes on. `len` when left out. */
  lens?: readonly number[];
  /** The words sung on it, drawn under the picture. */
  word?: string;
  /** What to say while waiting for it, light or no light. */
  ask?: string;
  /** The same letter anywhere on the piano counts. For single notes. */
  anyOctave?: boolean;
  /** With `anyOctave`: not the key played last. */
  elsewhere?: boolean;
}

/** A note the app plays under or over the learner. */
export interface BackingNote {
  start: number;
  len: number;
  midi: number;
}

interface PartBase {
  id: string;
  /** Short name, in the row of parts. */
  label: string;
  heading: string;
  text: readonly string[];
  /** The picture's text alternative. */
  alt: string;
  /** Length in beats, a whole number of bars. */
  beats: number;
  barLen: number;
  targets: readonly Target[];
  /** The picture above the keys: a roll of note pills, a staff, or the keys alone. */
  picture: "roll" | "staff" | "keys";
  /** Under the roll: the count, or the words. */
  foot?: "count" | "words";
  /**
   * Chords as pills with their name, not stacks of notes: one for each hand, or one
   * letter for both. "tune": the right hand's notes by height, and under them one
   * row for the left hand, a chord by its name.
   */
  names?: "hands" | "letter" | "tune";
}

export interface HearPart extends PartBase {
  kind: "hear";
  bpm: number;
  /** Chords under a tune the learner will play on its own. */
  backing?: readonly BackingNote[];
}
export interface PacePart extends PartBase {
  kind: "pace";
  /** Played through once for each entry, with that much light. */
  passes: readonly Help[];
  /** The text for each pass, when it changes. */
  passText?: readonly (readonly string[])[];
  /** Each bar is played first and its notes stay hidden until they are played back. */
  byEar?: boolean;
  /** The part with extra steps, for under 8: one hand after the other, then one held while the other plays. */
  under8?: { beats: number; targets: readonly Target[]; text?: readonly string[] };
}
export interface BeatPart extends PartBase {
  kind: "beat";
  bpm: number;
  help: Help;
  backing?: readonly BackingNote[];
  /** Played on the beat first: from the start to this beat, before the whole part. */
  warmUp?: { to: number; text: readonly string[] };
}
export interface FreePart extends PartBase {
  kind: "free";
  bpm: number;
  /** The keys that fit, shown on the keyboard. */
  keys: readonly number[];
  backing: readonly BackingNote[];
  /** The chords the app plays, for the roll to name as they go by. */
  chords?: readonly Target[];
}
export type Part = HearPart | PacePart | BeatPart | FreePart;

export interface Lesson {
  id: string;
  /** Its number in the 24-lesson map. */
  n: number;
  title: string;
  lead: string;
  parts: readonly Part[];
  /** What the learner can do now. */
  ability: string;
  /** The Theory section that explains it, and the link's words. */
  theory: { section: string; label: string };
  /** The song in Songs it leads to, and the link's words. */
  song?: { slug: string; label: string };
  /** Another page of the app it leads to, where it has no song. */
  onward?: { to: string; label: string };
  /** Which computer keys play it. */
  keysHint: string;
}
