// "At my pace": the app waits on one target until it is played. React-free.
//
// A target is met when every one of its notes has been struck since the last
// target and all are still down, so a chord counts only when it is held
// together, and holding the last chord down never plays the next one. Other
// keys still down do not matter. Notes are matched to the exact key: the same
// letter in another octave gets its own answer and is not a miss.

import type { Help, Target } from "./types.ts";

/** Misses in one place before its light comes back and the bar is offered alone. */
export const MISSES_FOR_HELP = 2;

export interface Walk {
  /** Index of the target being waited on; targets.length when finished. */
  at: number;
  /** Notes of this target struck and still down. */
  struck: readonly number[];
  /** Misses on this target. */
  misses: number;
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
  if (!target.notes.includes(midi)) {
    if (target.notes.some((n) => (n - midi) % 12 === 0)) return { walk, result: "octave" };
    return { walk: { ...walk, misses: walk.misses + 1 }, result: "miss" };
  }
  const struck = [...walk.struck.filter((n) => n !== midi && held.has(n)), midi];
  if (!target.notes.every((n) => struck.includes(n))) return { walk: { ...walk, struck }, result: "part" };
  const at = walk.at + 1;
  return { walk: walkFrom(at), result: at >= targets.length ? "done" : "hit" };
}

/** The target's notes not yet held. */
export const stillToAdd = (walk: Walk, target: Target): number[] => target.notes.filter((n) => !walk.struck.includes(n));

/** Whether the keys show this target. */
export function isLit(help: Help, target: Target, barLen: number, misses = 0): boolean {
  if (help === "lit" || misses >= MISSES_FOR_HELP) return true;
  return help === "first" && target.start % barLen === 0;
}

export const barOf = (target: Target, barLen: number): number => Math.floor(target.start / barLen + 1e-9);

/** The first target of the bar that target `at` is in: where a bar is heard again, and where a lesson resumes. */
export function barStart(targets: readonly Target[], at: number, barLen: number): number {
  const target = targets[at];
  if (!target) return 0;
  return targets.findIndex((t) => barOf(t, barLen) === barOf(target, barLen));
}
