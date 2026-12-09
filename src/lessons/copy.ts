// The runner's spoken line - what Robin says at each moment. Kept pure and
// separate from the runner's state machine so the wording is easy to scan.
// Every line comes from voice-lines.ts, so the bubble and the recorded clip
// always carry the same words.

import type { RewardSong, Step, Unit } from "../data/lessons.ts";
import { isTimedStep } from "./beat.ts";
import {
  COMMON,
  findNote,
  introLine,
  type Line,
  listenLine,
  playLine,
  stepLine,
  stepSubLine,
  thatWas,
} from "./voice-lines.ts";

export type Phase = "intro" | "step" | "listen" | "play" | "unlit" | "done";
type Flash = "none" | "correct" | "wrong";

interface BubbleArgs {
  phase: Phase;
  unit: Unit;
  step: Step | undefined;
  song: RewardSong | null;
  flash: Flash;
  lastWrong: string | null;
  songLast: boolean; // the final song note was just hit
  demoDone: boolean;
  target: string | null; // the note currently expected, if any
  /** Unlit replay: the current note's light has come back after a pause. */
  hint?: boolean;
  /** Unlit replay: the light came back at some point in this pass. */
  lightCameBack?: boolean;
  /** A timed step: what Robin is saying about the timing, if anything. */
  beatLine?: Line | null;
}

/** The bubble's lines (shown joined) and the smaller line under it, if any. */
export function runnerBubble({
  phase,
  unit,
  step,
  song,
  flash,
  lastWrong,
  songLast,
  demoDone,
  target,
  hint = false,
  lightCameBack = false,
  beatLine = null,
}: BubbleArgs): {
  lines: Line[];
  sub: Line | null;
} {
  const find = target ? findNote(target) : COMMON.findLit;

  if (phase === "intro") return { lines: [introLine(unit)], sub: null };

  if (phase === "step" && step) {
    if (flash === "wrong" && lastWrong) return { lines: [thatWas(lastWrong), find], sub: null };
    // A timed step keeps its own line while it is played: no "Nice!" on every beat.
    if (isTimedStep(step)) return { lines: [beatLine ?? stepLine(unit, step)], sub: null };
    if (flash === "correct") return { lines: [COMMON.nice], sub: null };
    return { lines: [stepLine(unit, step)], sub: stepSubLine(unit, step) };
  }

  if (phase === "listen" && song) {
    return { lines: [demoDone ? COMMON.yourTurn : listenLine(unit, song)], sub: null };
  }

  if (phase === "play" && song) {
    if (flash === "wrong" && lastWrong) return { lines: [COMMON.oops, find], sub: null };
    if (flash === "correct" && songLast) return { lines: [COMMON.youDidIt], sub: null };
    return { lines: [playLine(unit, song)], sub: null };
  }

  if (phase === "unlit" && song) {
    if (flash === "wrong" && lastWrong) return { lines: [COMMON.oops, find], sub: null };
    if (flash === "correct" && songLast) return { lines: [lightCameBack ? COMMON.youDidIt : COMMON.noLightDone], sub: null };
    if (hint) return { lines: [COMMON.findLit], sub: null };
    return { lines: [COMMON.noLight], sub: null };
  }

  return { lines: [], sub: null };
}
