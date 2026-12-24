// "With the beat": judging a run that keeps going whatever the learner does.
//
// Every input has a lag (the screen, a MIDI cable, the speakers), and it is
// about the same for each press. So the learner's own typical lag is measured
// first, as the median, and taken off before anything is judged. A target
// counts when each of its notes was pressed within TOLERANCE of a beat of its
// time; where notes come faster than that, half the gap to the nearest one.

import type { Target } from "./types.ts";

/** How far from its time a press may land, in beats. */
export const TOLERANCE = 0.3;
/** The most lag that is taken off, in ms. Beyond this the learner is late, not the equipment. */
export const MAX_LAG_MS = 200;
/** A run is steady at this share of targets on the beat, with few stray presses. */
export const STEADY_SHARE = 0.8;
export const STRAY_SHARE = 0.25;
/**
 * The most the notes that landed may wander, on average, and still be steady, in
 * ms. The share alone passed presses up to 190 ms out at 72 to the minute.
 */
export const MAX_SPREAD_MS = 80;

/** Clicks before the first note: a bar of four, or two bars of three, which one bar would make too short to catch. */
export const countInOf = (barLen: number): number => (barLen < 4 ? 2 * barLen : barLen);

/** One press, in ms from the first beat. */
export interface Press {
  midi: number;
  time: number;
}

export interface Judged {
  /** For each target, whether it was on the beat. */
  hits: readonly boolean[];
  on: number;
  /** Presses that matched nothing. */
  stray: number;
  /** How far the notes that landed were from their beat, on average, in ms. */
  spread: number;
  steady: boolean;
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** The learner's typical lag in ms: positive is late. */
export function lagOf(targets: readonly Target[], presses: readonly Press[], beatMs: number): number {
  const diffs: number[] = [];
  for (const t of targets) {
    for (const midi of t.notes) {
      let best: number | null = null;
      for (const p of presses) {
        if (p.midi !== midi) continue;
        const d = p.time - t.start * beatMs;
        if (Math.abs(d) <= beatMs / 2 && (best === null || Math.abs(d) < Math.abs(best))) best = d;
      }
      if (best !== null) diffs.push(best);
    }
  }
  return Math.max(-MAX_LAG_MS, Math.min(MAX_LAG_MS, median(diffs)));
}

/** How far target `i` may be missed by, in beats. */
export function toleranceAt(targets: readonly Target[], i: number): number {
  const gaps = [targets[i - 1], targets[i + 1]].filter(Boolean).map((t) => Math.abs(t.start - targets[i].start));
  return Math.min(TOLERANCE, ...gaps.map((g) => g / 2));
}

export function judgeRun(targets: readonly Target[], presses: readonly Press[], beatMs: number): Judged {
  const lag = lagOf(targets, presses, beatMs);
  const used = new Set<number>();
  const offs: number[] = [];
  const hits = targets.map((t, i) => {
    const within = toleranceAt(targets, i) * beatMs + 1e-6;
    let all = true;
    for (const midi of t.notes) {
      let best = -1;
      let bestD = Infinity;
      presses.forEach((p, k) => {
        if (used.has(k) || p.midi !== midi) return;
        const d = Math.abs(p.time - lag - t.start * beatMs);
        if (d <= within && d < bestD) {
          best = k;
          bestD = d;
        }
      });
      if (best >= 0) {
        used.add(best);
        offs.push(bestD);
      } else all = false;
    }
    return all;
  });
  const on = hits.filter(Boolean).length;
  const stray = presses.length - used.size;
  const asked = targets.reduce((n, t) => n + t.notes.length, 0);
  const spread = offs.length ? offs.reduce((a, b) => a + b, 0) / offs.length : 0;
  const steady =
    targets.length > 0 && on / targets.length >= STEADY_SHARE && stray <= asked * STRAY_SHARE && spread <= MAX_SPREAD_MS;
  return { hits, on, stray, spread, steady };
}

/** A bar needs this many notes to be worth practising alone. */
const NOTES_TO_PRACTISE = 3;

/** The bar with the most notes missed, or null when none was missed or its bars are too short to practise. */
export function weakestBar(targets: readonly Target[], hits: readonly boolean[], barLen: number): number | null {
  const bars = new Map<number, { notes: number; missed: number }>();
  targets.forEach((t, i) => {
    const bar = Math.floor(t.start / barLen + 1e-9);
    const b = bars.get(bar) ?? { notes: 0, missed: 0 };
    bars.set(bar, { notes: b.notes + 1, missed: b.missed + (hits[i] ? 0 : 1) });
  });
  let worst: number | null = null;
  let most = 0;
  for (const [bar, b] of bars) {
    if (b.notes >= NOTES_TO_PRACTISE && b.missed > most) {
      worst = bar;
      most = b.missed;
    }
  }
  return worst;
}

/**
 * The target to show at `pos` beats: each one appears half-way through the wait
 * for it, so there is time to move. Before the first beat it is the first.
 */
export function targetAt(targets: readonly Target[], pos: number): number {
  let i = 0;
  while (i + 1 < targets.length && pos >= (targets[i].start + targets[i + 1].start) / 2) i++;
  return i;
}
