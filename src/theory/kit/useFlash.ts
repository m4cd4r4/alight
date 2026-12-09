// A set of midi numbers that each clear themselves after a delay: a key held lit
// for a moment (a pad's chord for 600ms, a note head's key for 400ms, a fingertip
// badge grown for 300ms). Under reduced motion the callers draw no growth or glow,
// so a flash only changes a state, at once.

import { useCallback, useEffect, useRef, useState } from "react";

export function useFlash(ms: number): [ReadonlySet<number>, (midi: number) => void, (midis: readonly number[]) => void] {
  const [on, setOn] = useState<ReadonlySet<number>>(new Set());
  const timers = useRef(new Map<number, number>());
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);
  const flash = useCallback(
    (midi: number) => {
      window.clearTimeout(timers.current.get(midi));
      setOn((s) => new Set(s).add(midi));
      timers.current.set(
        midi,
        window.setTimeout(() => {
          setOn((s) => {
            const n = new Set(s);
            n.delete(midi);
            return n;
          });
          timers.current.delete(midi);
        }, ms),
      );
    },
    [ms],
  );
  const flashMany = useCallback((midis: readonly number[]) => midis.forEach(flash), [flash]);
  return [on, flash, flashMany];
}

/** True when the reader asked for less motion: no growth, no pulse, no glow. */
export const reducedMotion = (): boolean =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
