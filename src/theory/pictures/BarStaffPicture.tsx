// A picture of Play's own staff (or keys) with callouts: short words in a band
// above or below it, each joined by a leader line to the thing it names. Where a
// thing sits is read from the drawn picture (its bars, ring, notes and numbers),
// so a callout stays on its target at any width. Where the words go, and where
// each leader starts and stops, is placeCallouts (callout-place.ts, tested).

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { placeCallouts, type Placed, type Target } from "./callout-place.ts";
import { StaticBarStaff } from "./StaticBarStaff.tsx";

export type { Target } from "./callout-place.ts";

export interface Callout {
  text: string;
  side: "top" | "bottom";
  /** Finds the target inside the drawn picture, or null when it is not there. */
  find: (root: HTMLElement, at: (el: Element) => DOMRect) => Target | null;
}

/** A drawn picture in a box with callouts over it. */
export function CalloutBox({
  alt,
  callouts,
  watch,
  className = "th-barpic",
  children,
}: {
  alt: string;
  callouts: readonly Callout[];
  /** Anything that moves the targets: the chords and step drawn, say. */
  watch: readonly unknown[];
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [targets, setTargets] = useState<Map<Callout, Target>>(new Map());

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const at = (e: Element) => {
        const b = e.getBoundingClientRect();
        return new DOMRect(b.left - r.left, b.top - r.top, b.width, b.height);
      };
      const next = new Map<Callout, Target>();
      for (const c of callouts) {
        const t = c.find(el, at);
        if (t) next.set(c, t);
      }
      setSize((s) => (s.w === r.width && s.h === r.height ? s : { w: r.width, h: r.height }));
      setTargets(next);
    };
    measure();
    // The picture measures itself after its first paint, so look again a moment later.
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(measure));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => {
      window.cancelAnimationFrame(frame);
      ro?.disconnect();
    };
  }, [callouts, ...watch]);

  const placed = placeCallouts(
    callouts.filter((c) => targets.has(c)).map((c) => ({ text: c.text, side: c.side, t: targets.get(c)! })),
    size.w,
    size.h,
  );

  const draw = (p: Placed): ReactNode => (
    <g key={p.text}>
      {p.t.x2 !== undefined ? (
        <path className="th-guide" d={`M ${p.t.x} ${p.t.y - 6} V ${p.t.y} H ${p.t.x2} V ${p.t.y - 6}`} fill="none" />
      ) : null}
      <line className="th-guide" x1={p.leader.x1} y1={p.leader.y1} x2={p.leader.x2} y2={p.leader.y2} />
      <text className="th-text" x={p.x + p.w / 2} y={p.labelY} textAnchor="middle" fontSize={14}>
        {p.text}
      </text>
    </g>
  );

  return (
    <div className={className} ref={box} role="img" aria-label={alt}>
      {children}
      <svg className="th-barpic-over" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} aria-hidden="true" focusable="false">
        {placed.map(draw)}
      </svg>
    </div>
  );
}

export function BarStaffPicture({
  alt,
  chords,
  activeStep,
  callouts,
  fit,
}: {
  alt: string;
  chords: readonly string[];
  activeStep: number;
  callouts: readonly Callout[];
  /** Lay the bars out as a phone does (one line of two), whatever the screen. */
  fit?: boolean;
}) {
  return (
    <CalloutBox alt={alt} callouts={callouts} watch={[chords, activeStep, fit]}>
      <StaticBarStaff chords={chords} activeStep={activeStep} fit={fit} />
    </CalloutBox>
  );
}
