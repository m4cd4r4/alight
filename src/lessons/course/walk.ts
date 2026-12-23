// "At my pace": the app waits on one target until it is played. React-free.
//
// A target is met when every one of its notes has been struck since the last
// target and all are still down, so a chord counts only when it is held
// together, and holding the last chord down never plays the next one. Other
// keys still down do not matter. Notes are matched to the exact key: the same
// letter in another octave gets its own answer and is not a miss.

import type { Age } from "./store.ts";
import type { Help, Target } from "./types.ts";

/** Misses in one place before its light comes back and the bar is offered alone. */
export const missesForHelp = (age: Age): number => (age === "under8" ? 1 : 2);

export interface Walk {
  /** Index of the target being waited on; targets.length when finished. */
  at: number;
  /** Notes of this target struck and still down. */
  struck: readonly number[];
  /** Misses on this target. */
  misses: number;
  /** The key that met the last target. */
  last?: number;
}

export type PressResult =
  /** The target was met; the walk moved on. */
  | "hit"
  /** The last target was met. */
  | "done"
  /** A note of the chord, with others still to add. */
  | "part"
  /** The right letter in another octave. */
  | "octave"
  /** The key just played, where a different one was asked for. */
  | "same"
  | "miss";

export const walkFrom = (at = 0): Walk => ({ at, struck: [], misses: 0 });

/** One key pressed. `held` is every key down now, this one included. */
export function pressKey(
  walk: Walk,
  targets: readonly Target[],
  midi: number,
  held: ReadonlySet<number>,
): { walk: Walk; result: PressResult } {
  const target = targets[walk.at];
  if (!target) return { walk, result: "done" };
  if (target.anyOctave && (target.notes[0] - midi) % 12 === 0) {
    if (target.elsewhere && midi === walk.last) return { walk, result: "same" };
    return onwards(walk.at + 1, targets, midi);
  }
  if (!target.notes.includes(midi)) {
    if (target.notes.some((n) => (n - midi) % 12 === 0)) return { walk, result: "octave" };
    return { walk: { ...walk, misses: walk.misses + 1 }, result: "miss" };
  }
  const struck = [...walk.struck.filter((n) => n !== midi && held.has(n)), midi];
  if (!target.notes.every((n) => struck.includes(n))) return { walk: { ...walk, struck }, result: "part" };
  return onwards(walk.at + 1, targets, midi);
}

/**
 * A low note played in another octave, as the note the lesson asks for: a short
 * keyboard has no F2, and any low F does the same job. Only under the right hand.
 */
export function asLowNote(targets: readonly Target[], midi: number): number {
  const right = targets.flatMap((t) => (t.bass ? t.notes.slice(1) : t.notes));
  if (midi >= Math.min(60, ...right)) return midi;
  return targets.find((t) => t.bass && (t.notes[0] - midi) % 12 === 0)?.notes[0] ?? midi;
}

/** Every target is one note, so the microphone can check it. It cannot check chords (docs/mic/ACCURACY.md). */
export const canHear = (targets: readonly Target[]): boolean => targets.every((t) => t.notes.length === 1);

/** At my pace, how long the microphone is ignored after a note is taken: the end of its strike can set off the next one. */
export const MIC_REST_MS = 360;

/**
 * The microphone hears a letter, not which octave. The key it stands for is the
 * one of that letter in the tune, nearest to target `at`; a letter that is not in
 * the tune is the key nearest to that target.
 */
export function asHeard(targets: readonly Target[], at: number, midi: number): number {
  const near = targets[at]?.notes[0] ?? midi;
  let best = midi + 12 * Math.round((near - midi) / 12);
  let far = Infinity;
  targets.forEach((t, i) => {
    const same = t.notes.find((n) => (n - midi) % 12 === 0);
    if (same !== undefined && Math.abs(i - at) < far) {
      best = same;
      far = Math.abs(i - at);
    }
  });
  return best;
}

/** Self-check: where the walk goes after "I played it". One target where it has its own words, otherwise the rest of its bar. */
export function afterPlayed(targets: readonly Target[], at: number, barLen: number): number {
  const target = targets[at];
  if (!target || target.ask) return Math.min(at + 1, targets.length);
  const next = targets.findIndex((t) => barOf(t, barLen) > barOf(target, barLen));
  return next < 0 ? targets.length : next;
}

const onwards = (at: number, targets: readonly Target[], midi: number): { walk: Walk; result: PressResult } => ({
  walk: { ...walkFrom(at), last: midi },
  result: at >= targets.length ? "done" : "hit",
});

/** The target's notes not yet held. */
export const stillToAdd = (walk: Walk, target: Target): number[] => target.notes.filter((n) => !walk.struck.includes(n));

/** Whether the keys show this target. `helpAfter`: misses that bring its light back. */
export function isLit(help: Help, target: Target, barLen: number, misses: number, helpAfter: number): boolean {
  if (help === "lit" || misses >= helpAfter) return true;
  return help === "first" && target.start % barLen === 0;
}

export const barOf = (target: Target, barLen: number): number => Math.floor(target.start / barLen + 1e-9);

/** The beat a tune picture starts on: its row, or the bar itself (`byBar`), and never past the last full picture. */
export function pictureStart(bar: number, p: { barLen: number; beats: number; rowBeats: number; shown: number; byBar: boolean }): number {
  const first = p.byBar ? bar * p.barLen : Math.floor((bar * p.barLen) / p.rowBeats) * p.rowBeats;
  return Math.max(0, Math.min(first, p.beats - p.shown * p.rowBeats));
}

/** The first target of the bar that target `at` is in: where a bar is heard again, and where a lesson resumes. */
export function barStart(targets: readonly Target[], at: number, barLen: number): number {
  const target = targets[at];
  if (!target) return 0;
  return targets.findIndex((t) => barOf(t, barLen) === barOf(target, barLen));
}
