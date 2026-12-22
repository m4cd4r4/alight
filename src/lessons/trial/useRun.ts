// One clock for everything a trial lesson plays: a count-in, the clicks, and the
// notes, each in its real length. Sound is scheduled a little ahead on the audio
// clock, so it stays even; the picture follows performance.now(), the clock the
// learner's presses are stamped with.

import { useCallback, useEffect, useRef, useState } from "react";
import { getGraph } from "../../audio/context.ts";
import { stopAll } from "../../audio/engine.ts";
import { usePiano } from "../../audio/usePiano.ts";
import { noteName } from "../../hero/keys.ts";
import type { BackingNote } from "./types.ts";

const TICK_MS = 25;
const AHEAD_MS = 120;
/** Before the first click, so it is never late. */
const LEAD_MS = 150;
/** After the last beat, so a late last note is still caught. */
const TAIL_BEATS = 0.5;

export interface RunSpec {
  bpm: number;
  /** The first beat played; beats before it are skipped (hearing one bar again). */
  from?: number;
  /** Where it ends, in beats. */
  to: number;
  barLen: number;
  countIn: number;
  clicks: boolean;
  notes: readonly BackingNote[];
  /** Softer notes, for the app's part under the learner. */
  soft?: boolean;
  onDone?: () => void;
}

export type RunState = "idle" | "loading" | "running";

export interface Run {
  state: RunState;
  loadError: boolean;
  /** Beats since the first beat, moving in twelfths; below `from` while counting in. */
  pos: number;
  start: (spec: RunSpec) => void;
  stop: () => void;
  /** performance.now() time of beat 0, while running. */
  zero: () => number | null;
}

export function useRun(): Run {
  const { ready, loadError, prime, arm, playNote, click } = usePiano();
  const [state, setState] = useState<RunState>("idle");
  const [pos, setPos] = useState(0);
  const timer = useRef<number | null>(null);
  const waiting = useRef<RunSpec | null>(null);
  const zeroRef = useRef<number | null>(null);

  const halt = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    waiting.current = null;
    zeroRef.current = null;
    setState("idle");
  }, []);

  const stop = useCallback(() => {
    if (timer.current !== null) stopAll();
    halt();
  }, [halt]);

  const go = useCallback(
    (spec: RunSpec) => {
      const beatMs = 60000 / spec.bpm;
      const from = spec.from ?? 0;
      const first = from - spec.countIn;
      const now = performance.now();
      const zero = now + LEAD_MS - first * beatMs;
      // Audio time of a performance.now() time.
      const audioAt = getGraph().ctx.currentTime - now / 1000;
      const cues: { at: number; fire: (time: number) => void }[] = [];
      for (let b = first; b < (spec.clicks ? spec.to : from); b++) {
        const accent = (((b % spec.barLen) + spec.barLen) % spec.barLen) === 0;
        cues.push({ at: b, fire: (t) => click(accent, t) });
      }
      for (const n of spec.notes) {
        if (n.start < from - 1e-9 || n.start >= spec.to - 1e-9) continue;
        const duration = (n.len * beatMs * 0.95) / 1000;
        cues.push({ at: n.start, fire: (time) => playNote(noteName(n.midi), { melody: spec.soft, time, duration }) });
      }
      cues.sort((a, b) => a.at - b.at);

      zeroRef.current = zero;
      setPos(first);
      setState("running");
      let next = 0;
      let shown = first;
      const tick = () => {
        const t = performance.now();
        while (next < cues.length && zero + cues[next].at * beatMs <= t + AHEAD_MS) {
          const at = zero + cues[next].at * beatMs;
          // More than a tick late (a stalled page): skip it, so nothing plays in a burst.
          if (at > t - 2 * TICK_MS) cues[next].fire(Math.max(at, t) / 1000 + audioAt);
          next++;
        }
        const p = Math.floor(((t - zero) / beatMs) * 12) / 12;
        if (p !== shown) {
          shown = p;
          setPos(p);
        }
        if ((t - zero) / beatMs >= spec.to + TAIL_BEATS) {
          halt();
          spec.onDone?.();
        }
      };
      timer.current = window.setInterval(tick, TICK_MS);
      tick();
    },
    [click, halt, playNote],
  );

  const start = useCallback(
    (spec: RunSpec) => {
      stop();
      arm();
      if (ready) {
        go(spec);
        return;
      }
      waiting.current = spec;
      setState("loading");
      prime();
    },
    [arm, go, prime, ready, stop],
  );

  useEffect(() => {
    if (!ready || !waiting.current) return;
    const spec = waiting.current;
    waiting.current = null;
    go(spec);
  }, [ready, go]);

  useEffect(() => {
    if (loadError && waiting.current) halt();
  }, [loadError, halt]);

  // A hidden tab slows its timers to one a second, so the beat would break up.
  useEffect(() => {
    const hide = () => document.hidden && stop();
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [stop]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearInterval(timer.current);
      timer.current = null;
    },
    [],
  );

  const zero = useCallback(() => zeroRef.current, []);
  return { state, loadError, pos, start, stop, zero };
}
