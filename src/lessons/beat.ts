// The beat strand: steps judged on timing as well as on the right key.
//
// A pulse step plays one key with the app's beat; an echo step plays back a
// short rhythm the app played on one key. Both are judged on the GAPS between
// the child's presses, never on where a press lands against the app's click,
// so a constant input lag (a screen, a MIDI cable, the mic's 50 ms frames)
// cancels out. Each gap must be within TOLERANCE of a beat of the gap expected.
// On the mic, which can miss a re-strike of the same key, a gap that matches
// two expected gaps counts as both. A long pause starts the run again without
// judging it. A held note must stay down for its beats, less TOLERANCE.
//
// Off the beat: one retry, then the step moves on without its star.

import type { Step } from "../data/lessons.ts";

/** One beat, in ms: 100 bpm, brisk enough for young children. */
export const BEAT_MS = 600;
/** How far a gap may be from the gap expected, in beats. */
export const TOLERANCE = 0.3;
/** Tries after the first before a timed step moves on. */
export const RETRIES = 1;

export type PulseStep = Extract<Step, { kind: "pulse" }>;
export type EchoStep = Extract<Step, { kind: "echo" }>;
export type BeatStep = PulseStep | EchoStep;
export type HoldStep = Extract<Step, { kind: "note" }> & { hold: number };

export const isBeatStep = (step: Step | undefined): step is BeatStep => step?.kind === "pulse" || step?.kind === "echo";
export const isHoldStep = (step: Step | undefined): step is HoldStep =>
  step?.kind === "note" && typeof step.hold === "number" && step.hold > 0;
/** Steps whose star needs the timing kept: beat steps and held notes. */
export const isTimedStep = (step: Step | undefined): boolean => isBeatStep(step) || isHoldStep(step);

/** The gaps a beat step expects between presses, in beats. */
export function expectedGaps(step: BeatStep): number[] {
  if (step.kind === "pulse") return Array.from({ length: Math.max(0, step.beats - 1) }, () => 1);
  return step.rhythm.slice(0, -1);
}

/** How many presses a beat step asks for. */
export const pressCount = (step: BeatStep): number => (step.kind === "pulse" ? step.beats : step.rhythm.length);

/** When each note of an echo's rhythm sounds, in ms from the first. */
export function onsets(rhythm: number[], beatMs = BEAT_MS): number[] {
  const out: number[] = [];
  let t = 0;
  for (const beats of rhythm) {
    out.push(t);
    t += beats * beatMs;
  }
  return out;
}

/** A gap longer than this many beats means the child stopped and started again. */
export const restartAfter = (gaps: number[]): number => 2 * Math.max(1, ...gaps) + 0.5;

/** The presses so far in one try: when the last one landed and how many gaps matched. */
export interface BeatRun {
  last: number | null;
  matched: number;
}

export const NO_RUN: BeatRun = { last: null, matched: 0 };

export type Verdict = "going" | "kept" | "off";

interface JudgeOpts {
  beatMs?: number;
  /** The mic: a gap spanning two expected gaps is one missed re-strike, not a miss. */
  allowMissed?: boolean;
}

const near = (gap: number, want: number) => Math.abs(gap - want) <= TOLERANCE + 1e-9;

/** Judge one press, at `time` ms, against the gaps expected. */
export function addPress(run: BeatRun, time: number, gaps: number[], opts: JudgeOpts = {}): { run: BeatRun; verdict: Verdict } {
  const beatMs = opts.beatMs ?? BEAT_MS;
  const start = { run: { last: time, matched: 0 }, verdict: gaps.length === 0 ? "kept" : "going" } as const;
  if (run.last === null) return start;
  const gap = (time - run.last) / beatMs;
  if (gap > restartAfter(gaps)) return start;
  const want = gaps[run.matched];
  let matched = run.matched;
  if (near(gap, want)) matched += 1;
  else if (opts.allowMissed && matched + 1 < gaps.length && near(gap, want + gaps[matched + 1])) matched += 2;
  else return { run: NO_RUN, verdict: "off" };
  return { run: { last: time, matched }, verdict: matched >= gaps.length ? "kept" : "going" };
}

/**
 * On the mic, a run one gap short of the end is kept once the last note's time
 * has passed: the mic missed the final re-strike. On a screen or MIDI it waits.
 */
export const keptIfStopped = (run: BeatRun, gaps: number[], allowMissed: boolean): boolean =>
  allowMissed && run.last !== null && gaps.length > 0 && run.matched === gaps.length - 1;

/** How long after the last press `keptIfStopped` is checked, in beats. */
export const stoppedAfter = (gaps: number[]): number => (gaps[gaps.length - 1] ?? 1) + 2 * TOLERANCE;

/** How many of the step's notes the run has played, for the dots. */
export const notesPlayed = (run: BeatRun, gaps: number[]): number => (run.last === null ? 0 : Math.min(run.matched, gaps.length) + 1);

/** How long a held note must stay down, in ms. */
export const holdMs = (beats: number, beatMs = BEAT_MS): number => (beats - TOLERANCE) * beatMs;

/** After a try that missed the timing: try again, or move on without the star. */
export const afterOff = (retriesUsed: number): "retry" | "move-on" => (retriesUsed < RETRIES ? "retry" : "move-on");
