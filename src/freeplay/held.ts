// The notes held down on the Free play screen, as pure state. Every input
// (a MIDI keyboard, a pointer on the on-screen keys, computer keys and, in a
// later row, the microphone) writes into the same thing through press / release /
// replaceAll, keyed by source, so two inputs never undo each other: a note stays
// held until every source that pressed it has let go.
//
//   held    notes down right now (all sources), lowest first
//   shown   the chord on screen: the biggest set held since the keys were last
//           all up. Lifting fingers one at a time keeps the whole chord shown.
//   dimmed  true once nothing is held; the next press clears `shown` and starts
//           again.
//
// Notes are sharp-spelled scientific pitch ("C#4"), as src/midi/decode.ts gives.
// React-free; tested in held.test.ts.

import { Note } from "tonal";
import { LEFT_HAND } from "../music/hand-ranges.ts";
import type { Hand, VoicedNote } from "../music/types.ts";

export type HeldSource = "midi" | "pointer" | "keys" | "mic";

export interface HeldState {
  /** Notes down per source (sorted, no repeats). */
  readonly bySource: Readonly<Partial<Record<HeldSource, readonly string[]>>>;
  readonly held: readonly string[];
  readonly shown: readonly string[];
  readonly dimmed: boolean;
}

export const EMPTY_HELD: HeldState = { bySource: {}, held: [], shown: [], dimmed: false };

const midiOf = (note: string) => Note.midi(note) ?? -1;
const byPitch = (a: string, b: string) => midiOf(a) - midiOf(b);

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i]);
}

function unionOf(by: Readonly<Partial<Record<HeldSource, readonly string[]>>>): string[] {
  const all = new Set<string>();
  for (const list of Object.values(by)) for (const n of list ?? []) all.add(n);
  return [...all].sort(byPitch);
}

/** Rebuild the state after one source's list changed. */
function settle(prev: HeldState, by: HeldState["bySource"]): HeldState {
  const held = unionOf(by);
  if (held.length === 0) {
    // All keys up: keep the chord on screen, dimmed.
    return { bySource: by, held, shown: prev.shown, dimmed: prev.shown.length > 0 };
  }
  // From all-up the next press starts a fresh chord; otherwise the set held when
  // it was biggest stays (a tie goes to the newer set, so swapping one finger works).
  const fresh = prev.held.length === 0;
  const shown = fresh || held.length >= prev.shown.length ? held : prev.shown;
  return { bySource: by, held, shown, dimmed: false };
}

function withSource(state: HeldState, source: HeldSource, notes: readonly string[]): HeldState {
  const current = state.bySource[source] ?? [];
  if (sameList(current, notes)) return state;
  return settle(state, { ...state.bySource, [source]: notes });
}

/** A note went down from `source`. */
export function press(state: HeldState, note: string, source: HeldSource): HeldState {
  const mine = state.bySource[source] ?? [];
  if (mine.includes(note)) return state;
  return withSource(state, source, [...mine, note].sort(byPitch));
}

/** A note came up from `source`. Releasing a note that source never pressed does nothing. */
export function release(state: HeldState, note: string, source: HeldSource): HeldState {
  const mine = state.bySource[source] ?? [];
  if (!mine.includes(note)) return state;
  return withSource(
    state,
    source,
    mine.filter((n) => n !== note),
  );
}

/** Set everything `source` holds in one go (the mic reports a whole set each frame). */
export function replaceAll(state: HeldState, notes: readonly string[], source: HeldSource): HeldState {
  return withSource(state, source, [...new Set(notes)].sort(byPitch));
}

/** Let go of everything `source` holds (a blur, an unplugged keyboard). */
export function releaseAll(state: HeldState, source: HeldSource): HeldState {
  return replaceAll(state, [], source);
}

/**
 * Hand colour: the split Play uses (src/music/hand-ranges.ts), so teal and amber
 * mean the same on both screens. E3 and below is the left hand, F3 and up the right.
 */
export function handOf(note: string): Hand {
  return midiOf(note) <= LEFT_HAND.hiMidi ? "left" : "right";
}

/** Notes split into the two hands, shaped for the keyboards (no finger numbers: 0). */
export function splitHands(notes: readonly string[]): { left: VoicedNote[]; right: VoicedNote[] } {
  const left: VoicedNote[] = [];
  const right: VoicedNote[] = [];
  for (const note of notes) (handOf(note) === "left" ? left : right).push({ note, finger: 0 });
  return { left, right };
}
