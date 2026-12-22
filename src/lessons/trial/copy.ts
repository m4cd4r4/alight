// What the runner says. Same voice as Theory (docs/theory/STYLE.md): it says what
// was played and what to look for, never "wrong", and no exclamation marks.

import { letterOf } from "../../theory/kit/keys-model.ts";
import type { Judged } from "./timing.ts";
import type { Target } from "./types.ts";

export const COPY = {
  index: "Trial lessons",
  indexLead: "Two lessons in a new format. Try both, in any order.",
  parts: "Parts of this lesson",
  play: "Play",
  stop: "Stop",
  start: "Start",
  again: "Again",
  finish: "Finish",
  hearIt: "Hear it",
  hearBar: "Hear this bar",
  nextPass: "Again, with no light",
  speed: "Speed",
  speeds: { slow: "Slow", steady: "Steady", quick: "Quick" },
  loading: "Loading the piano sound.",
  loadError: "The piano sound did not load. Check your connection and try again.",
  countIn: "Count the clicks.",
  playing: "Play along.",
  listening: "Listen.",
  heard: "Hear it again, or go on.",
  passDone: "That is all of it.",
  connected: "Your MIDI keyboard is connected.",
  connect: "Connect keyboard",
  connecting: "Connecting",
  blocked: "MIDI is blocked in this browser's site settings.",
  noKeyboard: "No keyboard found. Plug it in and switch it on.",
  done: "Done",
  playAgain: "Play it again",
  /** The end of a lesson whose last part was not played on the beat. */
  end: "That is the whole lesson. Play it again any time.",
} as const;

export const partOf = (n: number, of: number) => `Part ${n} of ${of}`;
export const nextPart = (label: string) => `Next: ${label}`;
export const otherLesson = (title: string) => `Go to ${title}`;

/** "C", "C and E", "C, E and G". */
export function namesOf(midis: readonly number[]): string {
  const names = midis.map(letterOf);
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function askFor(target: Target): string {
  return target.notes.length === 1 ? `Play ${namesOf(target.notes)}.` : `Play ${namesOf(target.notes)} together.`;
}

export const keepHolding = (left: readonly number[]): string => `Keep holding. Add ${namesOf(left)}.`;

export const lookFor = (pressed: number, target: Target): string => `That was ${letterOf(pressed)}. Look for ${namesOf(target.notes)}.`;

/** The right letter in another octave. */
export function otherOctave(pressed: number, target: Target): string {
  const want = target.notes.find((n) => (n - pressed) % 12 === 0) ?? target.notes[0];
  const octaves = Math.abs(want - pressed) / 12;
  const far = octaves === 1 ? "one octave" : `${octaves} octaves`;
  const above = pressed > want;
  return `That is ${letterOf(pressed)}, ${far} too ${above ? "high" : "low"}. Move ${above ? "down" : "up"}.`;
}

export function resultOf(j: Judged, chords: boolean): string {
  const what = chords ? "chords" : "notes";
  if (j.on === 0 && j.stray === 0) return `Alight heard no ${what}. Play after the count-in.`;
  const score = `${j.on} of ${j.hits.length} ${what} on the beat.`;
  return j.steady ? `${score} That is steady.` : `${score} Try it slower, or go on.`;
}
