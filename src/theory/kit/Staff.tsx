// Kit S as a picture of its own: an SVG holding one staff or a grand staff.
// Picture sizes are given in px at the 16px line gap; under 640px of column
// width the gap is 12 and everything scales by 12/16 (k), so the staff keeps
// its proportions while the 14px words around it stay 14px.

import { useRef, type ReactNode } from "react";
import { drawStaff, type StaffNote, type StaffSpec } from "./staff-draw.tsx";
import { LOWER_BOTTOM, LOWER_TOP, UPPER_BOTTOM, UPPER_TOP, gapFor } from "./staff-model.ts";
import { useNarrow } from "./useNarrow.ts";

export interface StaffCtx {
  /** Px per line gap. */
  g: number;
  /** g / 16: scales picture x positions given at the wide size. */
  k: number;
  narrow: boolean;
  /** The picture's width, px. */
  width: number;
}

export interface StaffBuild {
  grand?: boolean;
  marks?: boolean;
  notes?: readonly StaffNote[];
  bright?: StaffSpec["bright"];
  /** Where the staff lines end, px (default: the picture's right edge). */
  x1?: number;
  /** Extra marks drawn over the staff, in the picture's px. */
  extra?: ReactNode;
}

interface StaffProps {
  label: string;
  /** Width in px at the 16px gap. */
  width: number;
  /** Room above the top line and below the lowest staff line, in g. */
  padTop?: number;
  padBottom?: number;
  /** Whether the picture is a grand staff (sets its height). */
  grand?: boolean;
  /** One staff alone: the bottom one. */
  only?: "lower";
  build: (ctx: StaffCtx) => StaffBuild;
}

export function Staff({ label, width, padTop = 2, padBottom = 2, grand, only, build }: StaffProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  const g = gapFor(narrow);
  const k = g / 16;
  const w = width * k;
  const b = build({ g, k, narrow, width: w });
  const topG = (only ? LOWER_TOP : UPPER_TOP) - padTop;
  const bottomG = (grand || only ? LOWER_BOTTOM : UPPER_BOTTOM) + padBottom;
  const h = (bottomG - topG) * g;
  return (
    <div className="th-staffpic" ref={wrap}>
      <svg
        className="th-staff-svg"
        viewBox={`0 ${topG * g} ${w} ${h}`}
        style={{ maxWidth: w }}
        role="img"
        aria-label={label}
        focusable="false"
      >
        {drawStaff({ g, x0: 1, x1: b.x1 ?? w - 1, grand: only ? true : (b.grand ?? grand), upper: !only, marks: b.marks, notes: b.notes, bright: b.bright })}
        {b.extra}
      </svg>
    </div>
  );
}
