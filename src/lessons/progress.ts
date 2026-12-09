// Lesson progress, persisted in localStorage. Tracks, per unit, whether it has
// been completed and the best star count earned. Degrades silently where
// storage is unavailable.

import { UNITS, unitById } from "../data/lessons.ts";
import { maxStars } from "./stars.ts";

export interface UnitResult {
  done: boolean;
  /** Best stars earned on this unit (see stars.ts). */
  stars: number;
}

export type Progress = Record<string, UnitResult>;

const KEY = "alight:lessons";

export function getProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Progress) : {};
  } catch {
    return {};
  }
}

function save(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage disabled - progress just won't persist */
  }
}

/**
 * A unit's best stars, capped at its current slots. Records saved when text
 * steps still earned a star can hold more than the unit now has.
 */
export function unitStars(id: string, p: Progress = getProgress()): number {
  const unit = unitById(id);
  if (!unit) return 0;
  return Math.min(p[id]?.stars ?? 0, maxStars(unit));
}

/** Record a unit result, keeping the best stars seen so far. Returns the merged progress. */
export function recordUnit(id: string, stars: number): Progress {
  const p = getProgress();
  p[id] = { done: true, stars: Math.max(stars, unitStars(id, p)) };
  save(p);
  return p;
}

export const isUnitDone = (id: string, p: Progress = getProgress()): boolean => Boolean(p[id]?.done);

/**
 * A unit is unlocked if it's the first, or the unit before it is done. Used to
 * highlight the recommended next step - the map still lets a parent open any
 * unit, this just marks the journey order.
 */
export function isUnitUnlocked(id: string, p: Progress = getProgress()): boolean {
  const i = UNITS.findIndex((u) => u.id === id);
  if (i <= 0) return true;
  return isUnitDone(UNITS[i - 1].id, p);
}

/** The first unit not yet done - where the "Continue" button points. */
export function nextUpId(p: Progress = getProgress()): string {
  const next = UNITS.find((u) => !isUnitDone(u.id, p));
  return (next ?? UNITS[0]).id;
}

export function totalStars(p: Progress = getProgress()): number {
  return UNITS.reduce((sum, u) => sum + unitStars(u.id, p), 0);
}
