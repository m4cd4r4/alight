// Kit S, drawing: a staff (or a grand staff) as SVG, in px, from a spec in g.
// A plain function that returns SVG, so it can sit in a picture of its own
// (Staff.tsx) or inside the band above a keyboard (Keys' overlay). It reuses
// Play's own classes (.sn-line, .sn-bar, .sn-ledger, .sn-head, .sn-ring,
// .sn-finger, .sn-mark-left, .sn-mark-right in src/styles/staff.css), so the
// look is Play's. Heights are measured from the upper staff's top line (y = 0).

import type { ReactNode } from "react";
import { accidentalGlyph } from "../../music/spell.ts";
import {
  HEAD_RX_G,
  HEAD_RY_G,
  LEDGER_G,
  LOWER_BOTTOM,
  LOWER_TOP,
  RING_G,
  UPPER_BOTTOM,
  UPPER_TOP,
  ledgersG,
  noteG,
  type Clef,
} from "./staff-model.ts";

export interface StaffNote {
  key: string;
  note: string;
  clef: Clef;
  /** Horizontal centre of the head, px. */
  x: number;
  hand: "left" | "right";
  finger?: number;
  ring?: boolean;
  /** Head size multiplier, 1 by default. */
  scale?: number;
  /** Make the head a button with a hit area at least 44px across. */
  button?: { label: string; onPress: () => void };
  /** A sharp, flat or natural before the head: -2 double flat .. 2 double sharp. Unset draws none. */
  accidental?: number;
  /** An open (whole-note) head: hollow, no fill. */
  open?: boolean;
  /** Px the head (and its ledger lines) sits right of `x`: a second's head nudged aside. */
  dx?: number;
  /** Which column left of the head the accidental sits in (0 nearest), so stacked sharps do not overlap. */
  accCol?: number;
}

export interface StaffSpec {
  /** Px per line gap. */
  g: number;
  x0: number;
  x1: number;
  /** Add the lower staff, joined to the upper by a line at the left. */
  grand?: boolean;
  /** Draw the upper staff (default true). */
  upper?: boolean;
  /** Play's triangle (right hand) and square (left hand), at the left of each staff. */
  marks?: boolean;
  notes?: readonly StaffNote[];
  /** Lines drawn light, `[clef, index from the bottom]`. */
  bright?: readonly (readonly [Clef, number])[];
}

const MARK_X_G = 1.6;
/** Font size of a sharp or flat, in g. */
const ACC_FONT_G = 2.2;

/** The y of a gap value, px. */
export const yPx = (g: number, gap: number) => gap * g;

function lines(g: number, x0: number, x1: number, top: number, bright: ReadonlySet<number>, prefix: string): ReactNode[] {
  return [0, 1, 2, 3, 4].map((i) => {
    const y = (top + i) * g;
    // `bright` holds the index from the bottom line.
    const light = bright.has(4 - i);
    return (
      <line
        key={`${prefix}${i}`}
        className={light ? "th-line-bright" : "sn-line"}
        x1={x0}
        x2={x1}
        y1={y}
        y2={y}
      />
    );
  });
}

function drawNote(n: StaffNote, g: number): ReactNode {
  const cx = n.x + (n.dx ?? 0);
  const cy = noteG(n.note, n.clef) * g;
  const s = n.scale ?? 1;
  const body = (
    <g className={`sn-note sn-${n.hand}`} transform={s === 1 ? undefined : `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
      {ledgersG(n.note, n.clef).map((ly) => (
        <line key={ly} className="sn-ledger" x1={cx - LEDGER_G * g} x2={cx + LEDGER_G * g} y1={ly * g} y2={ly * g} />
      ))}
      {n.ring ? <circle className="sn-ring" cx={cx} cy={cy} r={RING_G * g} /> : null}
      <ellipse className={n.open ? "sn-head sn-open" : "sn-head"} cx={cx} cy={cy} rx={HEAD_RX_G * g} ry={HEAD_RY_G * g} transform={`rotate(-18 ${cx} ${cy})`} />
      {n.accidental ? (
        <text
          className="sn-acc"
          x={n.x - (1.2 + (n.accCol ?? 0) * 1.5) * g}
          y={cy + 0.36 * ACC_FONT_G * g}
          textAnchor="end"
          style={{ fontSize: ACC_FONT_G * g }}
          aria-hidden="true"
        >
          {accidentalGlyph(n.accidental)}
        </text>
      ) : null}
      {n.finger !== undefined ? (
        <text className="sn-finger" x={cx + 1.4 * g} y={cy + 0.37 * g} style={{ fontSize: 1.06 * g }}>
          {n.finger}
        </text>
      ) : null}
    </g>
  );
  if (!n.button) return <g key={n.key}>{body}</g>;
  const { label, onPress } = n.button;
  return (
    <g
      key={n.key}
      className="th-hit th-notebtn"
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        onPress();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        if (!e.repeat) onPress();
      }}
    >
      <circle cx={cx} cy={cy} r={22} fill="transparent" />
      {body}
    </g>
  );
}

export function drawStaff(spec: StaffSpec): ReactNode {
  const { g, x0, x1, grand, marks, notes = [], bright = [] } = spec;
  const upper = spec.upper ?? true;
  const lit = (clef: Clef) => new Set(bright.filter(([c]) => c === clef).map(([, i]) => i));
  const bottom = grand ? LOWER_BOTTOM : UPPER_BOTTOM;
  const top = upper ? UPPER_TOP : LOWER_TOP;
  const mx = x0 + MARK_X_G * g;
  const k = g / 8;
  return (
    <g className="th-staff">
      {upper ? lines(g, x0, x1, UPPER_TOP, lit("treble"), "u") : null}
      {grand ? lines(g, x0, x1, LOWER_TOP, lit("bass"), "l") : null}
      <line className="sn-bar" x1={x0} x2={x0} y1={top * g} y2={bottom * g} />
      {marks && upper ? (
        <path
          className="sn-mark-right"
          d={`M${mx - 6 * k} ${(UPPER_TOP + 2) * g + 5 * k} L${mx + 6 * k} ${(UPPER_TOP + 2) * g + 5 * k} L${mx} ${(UPPER_TOP + 2) * g - 6 * k} Z`}
          aria-hidden="true"
        />
      ) : null}
      {marks && grand ? (
        <rect className="sn-mark-left" x={mx - 5 * k} y={(LOWER_TOP + 2) * g - 5 * k} width={10 * k} height={10 * k} aria-hidden="true" />
      ) : null}
      {notes.map((n) => drawNote(n, g))}
    </g>
  );
}
