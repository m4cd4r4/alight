// The trial lesson format (docs/lessons/PROJECT-PLAN.md, row 0): one lesson is
// six parts, and a part is one of three kinds. "hear" plays the notes to the
// learner; "pace" waits for each target; "beat" keeps going and judges timing.

/** How much light the keys give: every target, the first of each bar, or none. */
export type Help = "lit" | "first" | "none";

/** One note or chord to play. Times are in beats from the start of the part. */
export interface Target {
  start: number;
  len: number;
  /** Midi numbers, low to high. More than one is a chord. */
  notes: readonly number[];
  /** Right-hand finger for each note. */
  fingers: readonly number[];
  /** The words sung on it, drawn under the picture. */
  word?: string;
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
  /** A chord as one pill with its name, not a stack of notes. */
  chordName?: string;
}

export interface HearPart extends PartBase {
  kind: "hear";
  bpm: number;
}
export interface PacePart extends PartBase {
  kind: "pace";
  /** Played through once for each entry, with that much light. */
  passes: readonly Help[];
  /** The text for each pass, when it changes. */
  passText?: readonly (readonly string[])[];
}
export interface BeatPart extends PartBase {
  kind: "beat";
  bpm: number;
  help: Help;
  backing?: readonly BackingNote[];
}
export type Part = HearPart | PacePart | BeatPart;

export interface TrialLesson {
  id: string;
  /** Its number in the 18-lesson map. */
  n: number;
  title: string;
  lead: string;
  parts: readonly Part[];
  /** What the learner can do now. */
  ability: string;
  /** The Theory section that explains it, and the link's words. */
  theory: { section: string; label: string };
  /** Which computer keys play it. */
  keysHint: string;
}
