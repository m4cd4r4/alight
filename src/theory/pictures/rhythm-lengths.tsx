// rhythm.lengths.pic: four note shapes in printed music, each with its pills on
// a four-beat row and its length in words. Three columns: the shape, the beat
// row, the words. Shapes are drawn at g 16 in #f0f0f0 (no staff): an open head
// (stroke 2, no fill, 0.75g by 0.5g), a filled head, a stem 3.5g tall and 1.5
// wide from the head's right edge, and a 0.5g beam across two stems. Each shape
// is centred on its own beat row, pill and dots together; the numbers are in
// rhythm-models.ts, where a test keeps the words inside the picture.

import type { ReactNode } from "react";
import { drawBeats } from "../kit/beats-draw.tsx";
import type { Drawing } from "../kit/Canvas.tsx";
import { DOTTED_ROWS, G, LENGTH_ROWS, STEM_LEN, lengthsLayout, soundingAt, tickAt, type LengthRow } from "./rhythm-models.ts";

const RX = 0.75 * G;
const RY = 0.5 * G;

function shape(row: LengthRow, cx: number, y: number): ReactNode {
  const xs = row.heads.map((h) => cx + h);
  // A stem leaves the right edge of its head, 0.5 either side of that x.
  const stemX = (x: number) => x + RX - 1;
  return (
    <g className="th-shape">
      {row.stem
        ? xs.map((x) => <line key={`s${x}`} x1={stemX(x)} x2={stemX(x)} y1={y - 2} y2={y - STEM_LEN} stroke="#f0f0f0" strokeWidth={1.5} />)
        : null}
      {row.beam ? <rect x={stemX(xs[0]) - 0.75} y={y - STEM_LEN} width={stemX(xs[xs.length - 1]) - stemX(xs[0]) + 1.5} height={0.5 * G} fill="#f0f0f0" /> : null}
      {xs.map((x) => (
        <ellipse
          key={`h${x}`}
          cx={x}
          cy={y}
          rx={RX}
          ry={RY}
          transform={`rotate(-18 ${x} ${y})`}
          fill={row.open ? "none" : "#f0f0f0"}
          stroke="#f0f0f0"
          strokeWidth={row.open ? 2 : 0}
        />
      ))}
      {row.dot ? <circle cx={xs[0] + RX + 9} cy={y - 3} r={3.5} fill="#f0f0f0" /> : null}
    </g>
  );
}

/** The rows of shapes. `at`: how far the playing has got, a bar to a row. */
function shapes(lengths: readonly LengthRow[], at: number | null = null): Drawing {
  const layout = lengthsLayout(lengths);
  const node = lengths.map((row, i) => {
    const r = layout.rows[i];
    const here = at !== null && at >= 4 * i && at < 4 * (i + 1) ? at - 4 * i : null;
    const pills = row.pills.map((p) => ({ ...p, lit: soundingAt(p, here) }));
    const beats = drawBeats({ beats: 4, pills, ticking: tickAt(here) }, layout.beatsX, r.beatsTop);
    return (
      <g key={row.words}>
        {shape(row, layout.shapeW / 2, r.headY)}
        {beats.node}
        <text className="th-text" x={r.words.x} y={r.wordsY} fontSize={14}>
          {row.words}
        </text>
      </g>
    );
  });
  return { node, width: layout.width, height: layout.height };
}

export const rhythmLengths = (at: number | null): Drawing => shapes(LENGTH_ROWS, at);
export const dottedShapes = (): Drawing => shapes(DOTTED_ROWS);
