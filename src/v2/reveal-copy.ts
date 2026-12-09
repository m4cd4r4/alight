// Words for the Intro to the app (intro row 1). The reveal itself is wordless;
// these are the More panel's switch and reset, and the screen-reader line that
// names a newly shown control (never shown on screen).

import type { Feature } from "./reveal.ts";

export const REVEAL_COPY = {
  section: "Intro",
  showAll: "Show everything",
  restart: "Start the intro again",
  /** Screen readers only: said when a finished song reveals a feature. */
  announce: (name: string) => `New: ${name}`,
} as const;

/** Short names for the screen-reader line, one per reveal step. */
export const FEATURE_NAMES: Record<Feature, string> = {
  "chord-name": "chord names",
  stepper: "step buttons",
  speed: "speed, in More",
  pads: "chord pads",
  lyrics: "lyrics",
  broken: "broken chords, in More",
  "all-chords": "all chords, in More",
  beat: "count-in and metronome, in More",
  "sound-input": "sounds, MIDI and mic, in More",
  more: "everything else, in More",
};
