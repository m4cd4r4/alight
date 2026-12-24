// Kit B, drawing: a row of beats as SVG, in px, from a spec. A beat is a circle
// in #2b2b2b; beat 1 of each bar may be larger; count numbers sit under the
// beats (beat 1 of each bar brighter); note pills sit in a row above, with
// words above and syllables under them. A ticking beat fills with --accent.
// A plain function that returns SVG, so rows can be stacked in one picture.

import type { ReactNode } from "react";
import {
  BAR_GAP,
  BEAT_R,
  BIG_R,
  CELL,
  PILL_H,
  STACK_GAP,
  barBoundary,
  beatCentre,
  beatsMetrics,
  grid,
  pillBox,
  rowWidth,
  type Pill,
} from "./beats-model.ts";

export type { Pill };

export interface BeatsSpec {
  beats: number;
  /** Beats in a bar (default 4). */
  barLen?: number;
  cell?: number;
  gap?: number;
  /** Count numbers under the beats. */
  numbers?: boolean;
  /** Beat 1 of each bar drawn larger, in #9a9a9a. */
  bigFirst?: boolean;
  /** Beats drawn as outlined circles with their count number inside. */
  outlined?: readonly number[];
  /** The beat that is ticking now. */
  ticking?: number | null;
  pills?: readonly Pill[];
  /** Hairline between bars (default true). */
  hairline?: boolean;
  /** A word above the row, left-aligned, for each bar index. */
  barWords?: readonly string[];
}

export interface BeatsDrawn {
  node: ReactNode;
  width: number;
  height: number;
  /** y of the beat circles' centres, and of the foot of the row. */
  cy: number;
  /** Horizontal centre of beat i. */
  at: (i: number) => number;
}

export function drawBeats(spec: BeatsSpec, x0 = 0, y0 = 0): BeatsDrawn {
  const { beats, numbers, bigFirst, outlined = [], ticking = null, pills = [], hairline = true, barWords = [] } = spec;
  const barLen = spec.barLen ?? 4;
  const g = grid(barLen, spec.cell ?? CELL, spec.gap ?? BAR_GAP);
  // Pills may stack over one beat (a chord played together): row 0 is nearest the beats.
  const stackRows = pills.reduce((m, p) => Math.max(m, (p.row ?? 0) + 1), 0);
  const m = beatsMetrics({
    words: barWords.length > 0 || pills.some((p) => p.above),
    stackRows,
    syllables: pills.some((p) => p.below),
    numbers,
    bigFirst,
  });
  const pillRow = m.pillRow;
  const pillTop = y0 + m.pillTop;
  const cy = y0 + m.cy;
  const countY = y0 + m.countY;
  const height = m.height;
  const width = rowWidth(beats, g);
  const bars = Math.ceil(beats / barLen - 1e-9);

  const circles = Array.from({ length: beats }, (_, i) => {
    const cx = x0 + beatCentre(i, g);
    const first = i % barLen === 0;
    const on = ticking === i;
    const n = (i % barLen) + 1;
    if (outlined.includes(i)) {
      return (
        <g key={`b${i}`}>
          <circle cx={cx} cy={cy} r={BEAT_R} fill={on ? "var(--accent)" : "none"} stroke={on ? "var(--accent)" : "#9a9a9a"} strokeWidth={2} />
          <text className="th-text th-mono" x={cx} y={cy + 5} textAnchor="middle" fontSize={14} style={on ? { fill: "var(--accent-ink)" } : undefined}>
            {n}
          </text>
        </g>
      );
    }
    const big = bigFirst && first;
    return (
      <circle
        key={`b${i}`}
        className="th-beat"
        data-on={on || undefined}
        cx={cx}
        cy={cy}
        r={big ? BIG_R : BEAT_R}
        fill={on ? "var(--accent)" : big ? "#9a9a9a" : "#2b2b2b"}
      />
    );
  });

  const node = (
    <g className="th-beats">
      {hairline
        ? Array.from({ length: bars - 1 }, (_, b) => (
            <line
              key={`h${b}`}
              x1={x0 + barBoundary(b, g)}
              x2={x0 + barBoundary(b, g)}
              y1={pillTop}
              y2={cy + BIG_R}
              stroke="#ffffff14"
              strokeWidth={1}
            />
          ))
        : null}
      {barWords.map((w, b) => (
        <text key={`w${b}`} className="th-text" x={x0 + b * (barLen * g.cell + g.gap)} y={y0 + 14} fontSize={14}>
          {w}
        </text>
      ))}
      {pills.map((p, i) => {
        const box = pillBox(p.start, p.len, g);
        const px = x0 + box.x;
        // Row 0 is the lowest; the top of the stack is at pillTop.
        const py = pillTop + (stackRows - 1 - (p.row ?? 0)) * (PILL_H + STACK_GAP);
        const middle = p.aboveAnchor === "middle";
        return (
          <g key={`p${i}`}>
            <rect className="th-pill" data-lit={p.lit || undefined} x={px} y={py} width={box.width} height={PILL_H} rx={PILL_H / 2} />
            {p.text ? (
              <text className="th-pilltext" x={px + box.width / 2} y={py + 19} textAnchor="middle" fontSize={14}>
                {p.text}
              </text>
            ) : null}
            {p.above ? (
              <text className="th-text" x={middle ? px + box.width / 2 : px} y={y0 + 14} textAnchor={middle ? "middle" : "start"} fontSize={14}>
                {p.above}
              </text>
            ) : null}
            {p.below ? (
              <text className="th-text" x={px + box.width / 2} y={pillTop + pillRow + 17} textAnchor="middle" fontSize={14}>
                {p.below}
              </text>
            ) : null}
          </g>
        );
      })}
      {circles}
      {numbers
        ? Array.from({ length: beats }, (_, i) => (
            <text
              key={`n${i}`}
              className={i % barLen === 0 ? "th-text th-mono" : "th-quiet th-mono"}
              x={x0 + beatCentre(i, g)}
              y={countY}
              textAnchor="middle"
              fontSize={14}
            >
              {(i % barLen) + 1}
            </text>
          ))
        : null}
    </g>
  );

  return { node, width, height, cy, at: (i) => x0 + beatCentre(i, g) };
}
