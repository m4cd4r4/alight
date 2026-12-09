// The eight pictures of Notes and rhythm (docs/theory/PAGES.md, page "Notes and
// rhythm"). rhythm.beat is playable (RhythmBeat); rhythm.long-short is a
// picture only, its play button waits (intro ruling 21).

import type { ReactNode } from "react";
import { Canvas, type Drawing } from "../kit/Canvas.tsx";
import { drawBeats, type BeatsSpec, type Pill } from "../kit/beats-draw.tsx";
import { barBoundary, grid, rowWidth } from "../kit/beats-model.ts";
import { drawStaff } from "../kit/staff-draw.tsx";
import { RhythmBeat } from "./RhythmBeat.tsx";
import { RhythmFrames } from "./RhythmFrames.tsx";
import { rhythmLengths } from "./rhythm-lengths.tsx";
import { LONG_SHORT_PAD, TUNES, longShortWidth } from "./rhythm-models.ts";

type Picture = (alt: string) => ReactNode;

/** Several drawn pieces, side by side in one picture. */
const stack = (...parts: ReactNode[]): ReactNode =>
  parts.map((part, i) => <g key={i}>{part}</g>);

/** A row title, left-aligned, a little above its row. */
const title = (key: string, x: number, y: number, text: string): ReactNode => (
  <text key={key} className="th-text" x={x} y={y} fontSize={14}>
    {text}
  </text>
);

/** rhythm.note: four cards, two by two: high, low, long, short. */
function note(): Drawing {
  const W = 160;
  const H = 100;
  const GAP = 16;
  const LABEL = 28;
  const cell = 44;
  const cards = [
    { word: "high", note: "F5" },
    { word: "low", note: "E4" },
    { word: "long", beats: 3 },
    { word: "short", beats: 1 },
  ];
  const node = cards.map((c, i) => {
    const x = (i % 2) * (W + GAP);
    const y = Math.floor(i / 2) * (H + LABEL + GAP);
    const staff = "note" in c;
    return (
      <g key={c.word} transform={`translate(${x} ${y})`}>
        <rect width={W} height={H} rx={12} fill="#232323" />
        {staff
          ? <g transform="translate(0 22)">{drawStaff({ g: 14, x0: 20, x1: 140, notes: [{ key: "n", note: c.note!, clef: "treble", x: 80, hand: "right" }] })}</g>
          : (() => {
              const wide = c.beats! * cell - 8;
              return <rect className="th-pill" x={(W - wide) / 2} y={(H - 28) / 2} width={wide} height={28} rx={14} />;
            })()}
        <text className="th-text" x={W / 2} y={H + 20} textAnchor="middle" fontSize={14}>
          {c.word}
        </text>
      </g>
    );
  });
  return { node, width: W * 2 + GAP, height: (H + LABEL) * 2 + GAP };
}

/** rhythm.counting: twelve beats in three bars of four, beat 1 of each larger. */
function counting(narrow: boolean): Drawing {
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
    const row = drawBeats(base);
    const bw = barBoundary(0, grid()) - 8;
    return { node: stack(row.node, brace(4, bw, row.height + 4)), width: row.width, height: row.height + 34 };
  }
  // On a phone each bar gets a row of its own, so the numbers stay readable.
  const nodes: ReactNode[] = [];
  let y = 0;
  for (let b = 0; b < 3; b++) {
    const r = drawBeats({ ...base, beats: 4 }, 0, y);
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

/**
 * rhythm.long-short: two tunes as note pills over a beat row. A picture only.
 * A little room is kept at each side so no word touches the edge, and the second
 * row's half-beat pills are spread over wider cells so its syllables do not crowd.
 */
function longShort(): Drawing {
  const [a, b] = TUNES;
  const x0 = LONG_SHORT_PAD;
  const t1 = 0;
  const r1 = drawBeats({ beats: a.beats, numbers: true, pills: a.pills }, x0, t1 + 24);
  const t2 = t1 + 24 + r1.height + 28;
  const r2 = drawBeats({ beats: b.beats, cell: b.cell, numbers: true, pills: b.pills }, x0, t2 + 24);
  return {
    node: stack(title("t1", x0, t1 + 14, a.title), r1.node, title("t2", x0, t2 + 14, b.title), r2.node),
    x: 0,
    width: longShortWidth(),
    height: t2 + 24 + r2.height,
  };
}

/** rhythm.count-in: four counted beats, then four notes. */
function countIn(): Drawing {
  const g = grid();
  const pills: Pill[] = [4, 5, 6, 7].map((start) => ({ start, len: 1 }));
  const row = drawBeats({ beats: 8, outlined: [0, 1, 2, 3], pills, hairline: false, barWords: ["count-in", "you play"] });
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
function speed(): Drawing {
  const LEFT = 56;
  const W = 480;
  const slow = drawBeats({ beats: 4, cell: W / 4, gap: 0, hairline: false }, LEFT, 0);
  const fast = drawBeats({ beats: 8, barLen: 8, cell: W / 8, gap: 0, hairline: false }, LEFT, slow.height + 8);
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

export const RHYTHM_PICTURES: Record<string, Picture> = {
  "rhythm.note.pic": (alt) => <Canvas label={alt} build={note} />,
  "rhythm.beat.pic": (alt) => <RhythmBeat alt={alt} />,
  "rhythm.counting.pic": (alt) => <Canvas label={alt} build={counting} />,
  "rhythm.long-short.pic": (alt) => <Canvas label={alt} build={longShort} />,
  "rhythm.lengths.pic": (alt) => <Canvas label={alt} build={rhythmLengths} />,
  "rhythm.in-play.pic": (alt) => <RhythmFrames alt={alt} />,
  "rhythm.count-in.pic": (alt) => <Canvas label={alt} build={countIn} />,
  "rhythm.speed.pic": (alt) => <Canvas label={alt} build={speed} />,
};
