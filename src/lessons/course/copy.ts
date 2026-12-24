// What the runner says. Same voice as Theory (docs/theory/STYLE.md): it says what
// was played and what to look for, never "wrong", and no exclamation marks.

import { isBlack } from "../../hero/keys.ts";
import { letterOf } from "../../theory/kit/keys-model.ts";
import { MAX_SPREAD_MS, STEADY_SHARE, type Judged } from "./timing.ts";
import type { Target } from "./types.ts";
import { isMixed, leftCount } from "./walk.ts";

export const COPY = {
  index: "Lessons",
  allLessons: "All lessons",
  allDone: "You have played every lesson here. Open any one to play it again.",
  startLesson: "Start",
  carryOn: "Carry on",
  next: "Next",
  notReady: "Not ready yet",
  lastTime: "Last time:",
  fromMemory: "Play it from memory",
  age: "Age of the learner",
  under8: "Under 8",
  over8: "8 and over",
  ageLine: "The lessons are the same. Under 8 gives help sooner and suggests a break sooner.",
  reading: "Who reads the instructions",
  readToMe: "Read to me",
  illRead: "I'll read",
  helper: "For the person helping:",
  wake: "Click the page once to turn the sound on.",
  parts: "Parts of this lesson",
  here: "You are here",
  close: "Close",
  theory: "Theory",
  usedIn: "Play it in",
  play: "Play",
  stop: "Stop",
  start: "Start",
  again: "Again",
  finish: "Finish",
  hearIt: "Hear it",
  hearBar: "Hear this bar",
  nextPass: { lit: "Again", first: "Again, with less light", none: "Again, with no light" },
  turn: "Turn your phone sideways for wider keys.",
  turnForBar: "Turn your phone sideways to see the next bar.",
  whole: "Play all of it",
  /** Marks the line above the keys that says what to do. */
  now: "Now",
  hearFirst: "Listen to it first.",
  earFirst: "Press Play to hear the first bar.",
  yourTurn: "Your turn. Play it back.",
  freeDone: "That was your own tune. Play another, or finish.",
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
  /** An acoustic piano: the microphone for single notes, the learner's own ear for chords. */
  noCable: "My piano has no cable",
  noCableOff: "Use the keys on screen",
  noCableOn: "You check your own playing.",
  noCableChords: "Alight cannot hear chords, so you check your own playing.",
  iPlayed: "I played it",
  micBacking: "Press Start. Alight plays along here, so it does not check you.",
  micLow: "Press Start and follow the clicks. Alight does not check low notes here.",
  selfBeat: "Press Start and stay with the clicks. You check your own playing.",
  notChecked: "That is all of it. Play it again, or go on.",
  notCheckedShort: "Play that again, or play all of it.",
  freeOn: "Play another tune, or finish.",
  done: "Done",
  playAgain: "Play it again",
  /** The end of a lesson whose last part was not played on the beat. */
  end: "That is the whole lesson. Play it again any time.",
} as const;

/** For the grown-up beside a young learner, by part. Shown under the lesson with "Under 8". */
export const HELPER: Readonly<Record<string, string>> = {
  hear: "Listen together. Tap the beat on the table.",
  find: "Check the thumb is on the right key. Let them press.",
  pace: "Give them time to find each key before you point.",
  beat: "Count out loud together.",
  "no-light": "Say the name of a note only if they ask.",
  use: "Listen to the whole tune before you say anything.",
};

export const lessonOf = (n: number, of: number) => `Lesson ${n} of ${of}`;
export const daysPlayed = (days: number) => `Played on ${days} ${days === 1 ? "day" : "days"} this month.`;
export const playedFor = (minutes: number) => `You have played for ${minutes} minutes. This is a good place to stop.`;
export const partOf = (n: number, of: number) => `Part ${n} of ${of}`;
export const nextPart = (label: string) => `Next: ${label}`;
export const practiseBar = (bar: number) => `Practise bar ${bar + 1}`;
/** Self-check: the bar to play before pressing "I played it". */
export const playBar = (bar: number) => `Play bar ${bar + 1} on your piano.`;
/** The count-in in words: four clicks, or a bar of three counted twice (countInOf in timing.ts). */
const countIn = (barLen: number) => (barLen === 3 ? "count 1, 2, 3 twice" : "count four clicks");
export const barAlone = (bar: number, barLen = 4) => `Bar ${bar + 1} on its own. Press Start and ${countIn(barLen)}.`;
export const micBeat = (barLen = 4) => `Press Start. After ${barLen === 3 ? "six" : "four"} clicks, Alight listens.`;
/** A tune of the learner's own, on the black keys or the white ones. */
export const freeCopy = (colour: "black" | "white") => ({
  keys: `Press Start, or any ${colour} key.`,
  playing: `Play any ${colour} keys.`,
  silent: `Alight heard no notes. Press any ${colour} key.`,
});
/** Starting from the keys, so hands can stay on them. */
export const orPress = (target: Target) => `Press Start, or play ${letterOf(target.notes[0])}.`;
/** What the first key does next, from a MIDI keyboard. */
export const pressTo = (midi: number, what: string) => `Press ${letterOf(midi)} to ${what}.`;
export const otherLesson = (title: string) => `Go to ${title}`;

/** What to play when naming it would give it away: there is no light. */
export const playUnlit = (target: Target, first: boolean): string => {
  const which = first ? "first" : "next";
  if (target.notes.length === 1) return `Play the ${which} note.`;
  return target.chord && !isMixed(target) && !target.bass ? `Play the ${which} chord.` : `Play the ${which} notes together.`;
};
export const lessonIn = (n: number, title: string) => `Lesson ${n}: ${title}`;
export const moreOn = (title: string) => `More in Theory: ${title}`;

/** A pressed key as the lessons name it. Until sharps are taught (`sharps`), a black key has no letter. */
const pressedName = (midi: number, sharps: boolean): string => (isBlack(midi) && !sharps ? "a black key" : letterOf(midi));

/** "C", "C and E", "C, E and G". */
export function namesOf(midis: readonly number[], name: (midi: number) => string = letterOf): string {
  return listOf(midis.map((m) => name(m)));
}
const listOf = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Some of a target's notes by name; the left hand's is "low C", and its whole chord "the C chord". */
function namesIn(target: Target, midis: readonly number[]): string {
  const left = target.bass || isMixed(target) ? target.notes.slice(0, leftCount(target)) : [];
  const whole = left.length > 1 && left.every((n) => midis.includes(n));
  const names = midis.filter((n) => !whole || !left.includes(n)).map((n) => `${left.includes(n) ? "low " : ""}${letterOf(n)}`);
  return listOf(whole ? [`the ${target.chord} chord`, ...names] : names);
}

export function askFor(target: Target): string {
  const low = letterOf(target.notes[0]);
  if (target.bass) return target.notes.length === 1 ? `Play low ${low}.` : `Play low ${low} and the ${target.chord} chord together.`;
  if (isMixed(target)) {
    const n = leftCount(target);
    return `Left hand: ${n > 1 ? `the ${target.chord} chord` : `low ${low}`}. Right hand: ${namesOf(target.notes.slice(n))}.`;
  }
  if (target.chord && target.notes.length > 1) return `Play the ${target.chord} chord: ${namesOf(target.notes)}.`;
  return target.notes.length === 1 ? `Play ${namesOf(target.notes)}.` : `Play ${namesOf(target.notes)} together.`;
}

export const keepHolding = (left: readonly number[], target: Target): string => `Keep holding. Add ${namesIn(target, left)}.`;

/** A held note let go too soon. `from`: the target it was struck in. The lesson goes on either way. */
export const keepDown = (from: Target, midis: readonly number[]): string => {
  const n = leftCount(from);
  const left = midis.filter((m) => from.notes.indexOf(m) < n);
  const what = n > 1 && left.length > 0 ? `the ${from.chord} chord` : listOf(midis.map((m) => `${left.includes(m) ? "low " : ""}${letterOf(m)}`));
  return `Keep ${what} down while you play.`;
};

export const lookFor = (pressed: number, target: Target, sharps = false): string => `That was ${pressedName(pressed, sharps)}. Look for ${namesIn(target, target.notes)}.`;

/** A miss where the target has its own words, or is played by ear: the name of the note would give it away. */
export const thatWasThen = (pressed: number, then: string, sharps = false): string => `That was ${pressedName(pressed, sharps)}. ${then}`;
export const sameKey = (pressed: number): string => `That is the same ${letterOf(pressed)}. Find another one.`;
export const goHigher = (pressed: number, target: Target, sharps = false): string => thatWasThen(pressed, target.notes[0] > pressed ? "Go higher." : "Go lower.", sharps);

/** The right letter in another octave. */
export function otherOctave(pressed: number, target: Target, sharps = false): string {
  const same = target.notes.filter((n) => (n - pressed) % 12 === 0).sort((a, b) => Math.abs(a - pressed) - Math.abs(b - pressed));
  const want = same[0] ?? target.notes[0];
  const octaves = Math.abs(want - pressed) / 12;
  const far = octaves === 1 ? "one octave" : `${octaves} octaves`;
  const above = pressed > want;
  return `That is ${isBlack(pressed) && !sharps ? "" : `${letterOf(pressed)}, `}${far} too ${above ? "high" : "low"}. Move ${above ? "down" : "up"}.`;
}

/**
 * `weak`: the bar to practise, which the button under this offers. `heard`: judged
 * through the microphone, which misses some notes, so it says what Alight heard.
 */
export function resultOf(j: Judged, chords: boolean, weak: number | null = null, heard = false): string {
  const what = chords ? "chords" : "notes";
  if (j.on === 0 && j.stray === 0) return `Alight heard no ${what}. Play after the count-in.`;
  const score = `${heard ? "Alight heard " : ""}${j.on} of ${j.hits.length} ${what} on the beat.`;
  if (j.steady) return `${score} That is steady.`;
  if (weak !== null) return heard ? `${score} It missed some in bar ${weak + 1}.` : `${score} Bar ${weak + 1} slipped.`;
  // Nearly all there, but wandering round the clicks: slower would not help, listening does.
  if (j.on / j.hits.length >= STEADY_SHARE && j.spread > MAX_SPREAD_MS) return `${score} Some came early or late. ${heard ? "Keep counting after the clicks stop." : "Listen for the clicks."}`;
  if (j.on === j.hits.length) return `${score} There were extra notes. Play each one once.`;
  return `${score} Try it slower, or go on.`;
}
