// Small, self-contained helpers for the V2 Play view, split out of PlayView.tsx
// to keep the orchestrator focused on wiring the engine hooks to the kit. Pure /
// presentational only - nothing here touches the audio or playhead state.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { INSTRUMENT_LIST } from "../audio/instruments.ts";
import type { Voicing } from "../music/types.ts";

export const INSTRUMENT_OPTIONS = INSTRUMENT_LIST.map((d) => ({ value: d.id, label: d.label }));
export const HARDER_VOICING: Record<Voicing, Voicing> = { beginner: "simple", simple: "full", full: "full" };
export const MAX_TRANSPOSE = 11;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// Index of the lyric line covering a chord position (last line whose `at` <= i).
export function lineIndexAt(lines: { at: number }[], chordIndex: number): number {
  let k = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].at <= chordIndex) k = i;
    else break;
  }
  return k;
}

// Phones can't fit the two md keyboards side by side (~770px); drop to the sm
// size (which keeps note labels) so each hand fits when the CSS stacks them.
export function useCompactViewport(): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 640px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const onChange = () => setCompact(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return compact;
}

/**
 * One hand's keyboard in a sideways scroller. On phones the keys are wider than
 * the screen (CSS, v2-play.css), so after each chord change this scrolls the lit
 * keys (or, with none lit, the next chord's keys) to the middle. Where the
 * keyboard fits, there is nothing to scroll and this does nothing.
 */
export function HandScroll({ notesKey, children }: { notesKey: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const lit = box.querySelectorAll<HTMLElement>(".pck-key.is-now, .pck-key.is-dim");
    const keys = lit.length > 0 ? lit : box.querySelectorAll<HTMLElement>(".pck-key.is-next");
    if (keys.length === 0) return;
    const origin = box.getBoundingClientRect().left - box.scrollLeft;
    let lo = Infinity;
    let hi = -Infinity;
    keys.forEach((k) => {
      const r = k.getBoundingClientRect();
      lo = Math.min(lo, r.left - origin);
      hi = Math.max(hi, r.right - origin);
    });
    const left = hi - lo >= box.clientWidth ? lo - 8 : (lo + hi) / 2 - box.clientWidth / 2;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }, [notesKey]);
  return (
    <div className="v2-hand-scroll" ref={ref}>
      {children}
    </div>
  );
}

// The "next chord lands in Xs" cue. The playhead advances in a ref (no per-frame
// re-render), so this tiny child polls getCurrentTime with its own rAF loop - the
// 60fps state stays scoped here (usePlayAlong.ts:146, review risk 2).
export function NextChordCue({
  start,
  nextStart,
  playing,
  getCurrentTime,
}: {
  start: number;
  nextStart: number;
  playing: boolean;
  getCurrentTime: () => number;
}) {
  const [t, setT] = useState(getCurrentTime);
  // Re-read on a chord change too: stepping while paused moves the playhead.
  useEffect(() => {
    if (!playing) {
      setT(getCurrentTime());
      return;
    }
    let raf = 0;
    const tick = () => {
      setT(getCurrentTime());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, getCurrentTime, start, nextStart]);
  const landsIn = Math.max(0, nextStart - t);
  const chordProgress = nextStart > start ? clamp01((t - start) / (nextStart - start)) : 0;
  return (
    <div className="v2-lands" aria-label={`Next chord lands in ${landsIn.toFixed(1)} seconds`}>
      <div className="v2-lands-bar">
        <span style={{ transform: `scaleX(${chordProgress})` }} />
      </div>
      <span className="v2-lands-text t-mono">in {landsIn.toFixed(1)}s</span>
    </div>
  );
}
