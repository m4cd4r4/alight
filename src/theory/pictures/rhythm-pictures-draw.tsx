// The beat rows behind three rhythm pictures (docs/theory/PAGES.md, page "Notes and
// rhythm"): counting, the count-in, and fast and slow. RhythmListen.tsx plays them
// and says which beat is ticking.

import type { ReactNode } from "react";
import type { Drawing } from "../kit/Canvas.tsx";
import { drawBeats, type BeatsSpec, type Pill } from "../kit/beats-draw.tsx";
import { barBoundary, grid, rowWidth } from "../kit/beats-model.ts";
import { soundingAt, tickAt } from "./rhythm-models.ts";

/** Several drawn pieces, side by side in one picture. */
const stack = (...parts: ReactNode[]): ReactNode =>
  parts.map((part, i) => <g key={i}>{part}</g>);

/** rhythm.counting: twelve beats in three bars of four, beat 1 of each larger. */
export function countingRows(ticking: number | null, narrow: boolean): Drawing {
  const brace = (x1: number, x2: number, y: number) => (
    <g key="brace">
      <path className="th-guide" d={`M ${x1} ${y - 6} V ${y} H ${x2} V ${y - 6}`} fill="none" />
      <text className="th-text" x={(x1 + x2) / 2} y={y + 20} textAnchor="middle" fontSize={14}>
        one bar
      </text>
    </g>
  );
  const base: BeatsSpec = { beats: 12, numbers: true, bigFirst: true };
  if (!narrow) {
    const row = drawBeats({ ...base, ticking });
    const bw = barBoundary(0, grid()) - 8;
    return { node: stack(row.node, brace(4, bw, row.height + 4)), width: row.width, height: row.height + 34 };
  }
  // On a phone each bar gets a row of its own, so the numbers stay readable.
  const nodes: ReactNode[] = [];
  let y = 0;
  for (let b = 0; b < 3; b++) {
    const r = drawBeats({ ...base, beats: 4, ticking: ticking === null ? null : ticking - 4 * b }, 0, y);
    nodes.push(r.node);
    if (b === 0) {
      nodes.push(brace(4, r.width - 4, y + r.height + 4));
      y += r.height + 34;
    } else {
      y += r.height + 8;
    }
  }
  return { node: stack(...nodes), width: rowWidth(4, grid()), height: y };
}

/** rhythm.count-in: four counted beats, then four notes. `at`: how far the playing has got, from the first counted beat. */
export function countInRow(at: number | null): Drawing {
  const g = grid();
  const pills: Pill[] = [4, 5, 6, 7].map((start) => ({ start, len: 1, lit: soundingAt({ start, len: 1 }, at) }));
  const row = drawBeats({ beats: 8, outlined: [0, 1, 2, 3], ticking: tickAt(at), pills, hairline: false, barWords: ["count-in", "you play"] });
  const x = barBoundary(0, g);
  return {
    node: stack(
      row.node,
      <line x1={x} x2={x} y1={0} y2={row.cy + 18} stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" />,
    ),
    width: row.width,
    height: row.height,
  };
}

/** rhythm.speed: the same width, four beats then eight. */
export function speedRows(slowTick: number | null, fastTick: number | null): Drawing {
  const LEFT = 56;
  const W = 480;
  const slow = drawBeats({ beats: 4, cell: W / 4, gap: 0, hairline: false, ticking: slowTick }, LEFT, 0);
  const fast = drawBeats({ beats: 8, barLen: 8, cell: W / 8, gap: 0, hairline: false, ticking: fastTick }, LEFT, slow.height + 8);
  const name = (text: string, r: { cy: number }) => (
    <text key={text} className="th-text" x={0} y={r.cy + 5} fontSize={14}>
      {text}
    </text>
  );
  return {
    node: stack(slow.node, fast.node, name("slow", slow), name("fast", fast)),
    width: LEFT + W,
    height: slow.height + 8 + fast.height,
  };
}
