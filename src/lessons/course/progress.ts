// What the Lessons home says about progress: which lesson is next, what to play
// again from memory, and how many days were played this month. React-free, and
// every function takes the time it needs, so it can be tested.

import type { Place } from "./store.ts";
import type { Lesson } from "./types.ts";

type Places = Readonly<Record<string, Place | undefined>>;

/** Left part-way, and never finished. */
export const isStarted = (p: Place | undefined): boolean => !!p && !p.done && (p.part > 0 || p.pass > 0 || p.at > 0);

/** The local calendar day, "2026-12-23". */
export function dayOf(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * The lesson to offer. One left half-way comes first, the latest if there are
 * several. Otherwise the first one not done after the last one finished, so a
 * learner who starts at the chords is not sent back to the start. Then any not
 * done, and null when all are.
 */
export function nextLesson<L extends { id: string; n: number }>(lessons: readonly L[], places: Places): L | null {
  const when = (l: L) => places[l.id]?.when ?? 0;
  const latest = (ls: readonly L[]) => ls.reduce<L | null>((a, b) => (a && when(a) >= when(b) ? a : b), null);
  const open = latest(lessons.filter((l) => isStarted(places[l.id])));
  if (open) return open;
  const todo = lessons.filter((l) => !places[l.id]?.done);
  const last = latest(lessons.filter((l) => places[l.id]?.done));
  return todo.find((l) => last && l.n > last.n) ?? todo[0] ?? null;
}

/** The lesson finished last, when that was on an earlier day: a tune to play again from memory. */
export function recallLesson(lessons: readonly Lesson[], places: Places, now: number): Lesson | null {
  const done = lessons.filter((l) => places[l.id]?.done).sort((a, b) => (places[b.id]?.when ?? 0) - (places[a.id]?.when ?? 0));
  const last = done[0];
  const when = last ? (places[last.id]?.when ?? 0) : 0;
  return last && when > 0 && dayOf(when) < dayOf(now) ? last : null;
}

/** Where a lesson is played from memory: its part with no light, on the pass with the least. */
export function memoryPlace(lesson: Lesson): { part: number; pass: number } {
  const part = Math.max(0, lesson.parts.findIndex((p) => p.id === "no-light"));
  const p = lesson.parts[part];
  return { part, pass: p.kind === "pace" ? p.passes.length - 1 : 0 };
}

export function daysThisMonth(days: readonly string[], now: number): number {
  const month = dayOf(now).slice(0, 7);
  return new Set(days.filter((d) => d.startsWith(month))).size;
}

/** Minutes to play before a stop is suggested. */
export const STOP_AFTER = { under8: 8, over8: 15 } as const;
/** A gap this long starts a new sitting. */
const NEW_SITTING_MS = 30 * 60000;

/** How long this sitting has lasted, from the times a part was opened. */
export function sitting(prev: { from: number; last: number } | null, now: number): { from: number; last: number } {
  return prev && now - prev.last < NEW_SITTING_MS ? { from: prev.from, last: now } : { from: now, last: now };
}
