// Single steps for "Find the keys" in the lessons for both hands, and the extra
// ones for under 8. A step is one target with its own words.

import { leftChordRow, onMiddleC, type LowChord } from "./tunes.ts";
import type { Target } from "./types.ts";

/** One right-hand note. */
export const right = (start: number, midi: number, len: number, ask: string, finger = onMiddleC(midi)): Target => ({ start, len, notes: [midi], fingers: [finger], ask });
/** One left-hand note, held for `hold` beats. */
export const low = (start: number, midi: number, finger: number, len: number, ask: string, hold = len): Target => ({ start, len, notes: [midi], fingers: [finger], left: 1, lens: [hold], ask });
/** A left-hand chord, held for `hold` beats. */
export const chord = (start: number, name: LowChord, len: number, ask: string, hold = len): Target => {
  const [t] = leftChordRow([[name, len]]);
  return { ...t, start, ask, lens: t.notes.map(() => hold) };
};
/** A left-hand chord with one right-hand note. */
export const both = (start: number, name: LowChord, midi: number, len: number, ask: string, finger = onMiddleC(midi)): Target => {
  const [t] = leftChordRow([[name, len]]);
  return { ...t, start, ask, notes: [...t.notes, midi], fingers: [...t.fingers, finger] };
};

/** Under 8, "Find the keys" has eight more beats: one hand after the other, then one holding under the other. */
const EXTRA = 8;
const later = (steps: readonly Target[], by: number): Target[] => steps.map((t) => ({ ...t, start: t.start + by }));
const endOf = (steps: readonly Target[]): number => Math.max(...steps.map((t) => t.start + t.len));
export const before = (find: readonly Target[], extra: readonly Target[]) => ({ beats: EXTRA + endOf(find), targets: [...extra, ...later(find, EXTRA)] });
export const after = (find: readonly Target[], extra: readonly Target[]) => ({ beats: endOf(find) + EXTRA, targets: [...find, ...later(extra, endOf(find))] });

export const START_AND_COUNT = "Press Start and count four clicks, then play.";
export const LESS_LIGHT = ["Now only count 1 of each bar lights up."] as const;
