// staff.clefs.pic: Play's triangle and square, equal to the treble and bass clef
// of printed music. Two grand staff openings, 150 wide, with an equals sign
// between; under 640px they stack. The clef outlines are Bravura's (kit/clefs.ts).

import type { ReactNode } from "react";
import { Canvas, type Drawing } from "../kit/Canvas.tsx";
import { BASS_CLEF_PATH, CLEF_UNITS_PER_GAP, TREBLE_CLEF_PATH } from "../kit/clefs.ts";
import { drawStaff } from "../kit/staff-draw.tsx";
import { LOWER_BOTTOM, gapFor, lineG } from "../kit/staff-model.ts";

const OPEN_W = 150;
const TITLE_H = 28;
const EQ_W = 50;
const EQ_H = 40;

function opening(g: number, w: number, x: number, y: number, title: string, printed: boolean): ReactNode {
  const x1 = w - 16;
  const top = y + TITLE_H + 1.6 * g;
  const s = g / CLEF_UNITS_PER_GAP;
  return (
    <g key={title} transform={`translate(${x} ${top})`}>
      <text className="th-text" x={0} y={-1.6 * g - 8} fontSize={14}>
        {title}
      </text>
      {drawStaff({
        g,
        x0: 1,
        x1,
        grand: true,
        marks: !printed,
        bright: printed ? [["treble", 1], ["bass", 3]] : undefined,
      })}
      {printed ? (
        <>
          <path className="th-clef" d={TREBLE_CLEF_PATH} transform={`translate(${0.7 * g} ${lineG("treble", 1) * g}) scale(${s})`} />
          <path className="th-clef" d={BASS_CLEF_PATH} transform={`translate(${0.7 * g} ${lineG("bass", 3) * g}) scale(${s})`} />
          <text className="th-text th-mono" x={x1 + 6} y={lineG("treble", 1) * g + 5} fontSize={14}>
            G
          </text>
          <text className="th-text th-mono" x={x1 + 6} y={lineG("bass", 3) * g + 5} fontSize={14}>
            F
          </text>
        </>
      ) : null}
    </g>
  );
}

function build(narrow: boolean): Drawing {
  const g = gapFor(narrow);
  const w = OPEN_W * (g / 16);
  const blockH = TITLE_H + 1.6 * g + LOWER_BOTTOM * g + 0.6 * g;
  if (narrow) {
    const height = blockH * 2 + EQ_H;
    return {
      width: w,
      height,
      node: (
        <>
          {opening(g, w, 0, 0, "Play", false)}
          <text className="th-quiet th-eq" x={w / 2} y={blockH + EQ_H / 2 + 10} textAnchor="middle" fontSize={28}>
            =
          </text>
          {opening(g, w, 0, blockH + EQ_H, "Printed music", true)}
        </>
      ),
    };
  }
  const width = w * 2 + EQ_W;
  return {
    width,
    height: blockH,
    node: (
      <>
        {opening(g, w, 0, 0, "Play", false)}
        <text className="th-quiet th-eq" x={w + EQ_W / 2} y={TITLE_H + 1.6 * g + 6.5 * g + 10} textAnchor="middle" fontSize={28}>
          =
        </text>
        {opening(g, w, w + EQ_W, 0, "Printed music", true)}
      </>
    ),
  };
}

export function ClefsPicture({ alt }: { alt: string }) {
  return <Canvas label={alt} build={build} />;
}
