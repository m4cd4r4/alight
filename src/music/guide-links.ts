// Guide links on Play's staff (intro row 3, ruling 24): the hand marks at the start of
// each system open the Theory page "The staff"; a chord name over a bar opens "Chords".
// Tapping the bar itself (jump) and a key (play) are not links and stay as they are.
//
// Pure functions, so node:test covers them: which page a target opens, the words a
// screen reader hears, how big each tap target is, and the mark that lets Play pick
// the song back up where it was left when the player comes back from the guide.

import { theoryPath } from "../theory/content/index.ts";
import { CLEF_W } from "./staff-bars.ts";

export type GuideTarget = { kind: "staff" } | { kind: "chord"; name: string };

/** The Theory page a target opens: "The staff" for the hand marks, "Chords" for a chord name. */
export function guidePath(target: GuideTarget): string {
  return theoryPath(target.kind === "staff" ? "staff" : "chords");
}

/** The words for a screen reader. `name` is the chord as it is written on the staff. */
export function guideLabel(target: GuideTarget): string {
  if (target.kind === "staff") return "About the staff";
  return target.name ? `About chords: ${target.name}` : "About chords";
}

/** Least size of a tap target, in screen pixels. */
export const MIN_TOUCH_PX = 24;

/** A tap target in the staff's own units (the drawing is scaled by 0.875 to 1.4 px per unit). */
export interface Hit {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Height of every guide target: 28 units is 24.5 px at the smallest scale (a phone, 7 px line gap). */
export const HIT_H = 28;

const MARK_HIT_X = 6;

/** The tap target round a hand mark whose middle is at `midY`: the clef zone, brace to first bar. */
export function markHit(midY: number): Hit {
  return { x: MARK_HIT_X, y: midY - HIT_H / 2, width: CLEF_W - MARK_HIT_X, height: HIT_H };
}

/** Width in units of a chord name drawn at 14 px bold. A little generous, so the hit never falls short. */
const nameWidth = (text: string) => text.length * 9 + 10;

/**
 * The tap target for the chord name `text` centred on `x` in a bar spanning x0..x1.
 * At least HIT_H wide, at most the name's own width plus padding, never past the
 * bar or the middle of the gap to a neighbouring name on the same bar.
 */
export function nameHit(text: string, x: number, nameY: number, x0: number, x1: number, prevX?: number, nextX?: number): Hit {
  const half = Math.max(HIT_H, nameWidth(text)) / 2;
  const left = Math.max(x0, x - half, prevX === undefined ? -Infinity : (prevX + x) / 2);
  const right = Math.min(x1, x + half, nextX === undefined ? Infinity : (x + nextX) / 2);
  return { x: left, y: nameY - 16, width: Math.max(0, right - left), height: HIT_H };
}

// ---- Coming back --------------------------------------------------------------------
// The guide is a page on the history stack, so the browser's Back button returns to the
// song. A song opened from a link normally starts at the top, so before leaving, the
// current history entry is marked with the chord the player was on; Play reads the mark
// when it mounts again and resumes there. The chord lives in the history entry itself,
// so it works for a song opened from a link as well as one picked from the library.

export const RETURN_KEY = "alightGuideReturn";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The history state with the mark added (the chord to come back to, when known); every other key is kept. */
export function withReturnMark(state: unknown, chord?: number): Record<string, unknown> {
  const mark = chord !== undefined && Number.isInteger(chord) && chord >= 0 ? chord : true;
  return { ...(isObject(state) ? state : {}), [RETURN_KEY]: mark };
}

export function hasReturnMark(state: unknown): boolean {
  return isObject(state) && (state[RETURN_KEY] === true || returnChord(state) !== null);
}

/** The chord stored in the mark, or null when there is no mark or it holds no chord. */
export function returnChord(state: unknown): number | null {
  if (!isObject(state)) return null;
  const v = state[RETURN_KEY];
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}

/** The history state with the mark taken off; null when nothing else is left in it. */
export function withoutReturnMark(state: unknown): Record<string, unknown> | null {
  if (!isObject(state)) return null;
  const { [RETURN_KEY]: _mark, ...rest } = state;
  return Object.keys(rest).length ? rest : null;
}
