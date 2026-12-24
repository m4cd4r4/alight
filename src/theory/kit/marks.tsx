// Kit marks: the guide lines, arrowheads, brackets, arcs and hand legends that
// sit in a picture's bands. Plain functions that return SVG, so a picture reads
// as a list of marks. Guide lines are 1.5 wide, #9a9a9a, round caps; dotted
// guides use dash "2 4"; arrowheads are 8 long. Styles: .th-guide, .th-head,
// .th-text, .th-quiet, .th-mono in src/styles/v2-theory.css.

import type { ReactNode } from "react";
import type { Hand } from "../../hero/keys.ts";
import type { KeysGeometry } from "./Keys.tsx";
import { KEY_H, MIDDLE_C } from "./keys-model.ts";
import { textWidth } from "./text-model.ts";

const HEAD = 8;

/** The triangle of an arrowhead whose tip is at (x, y), pointing along `angle` (radians). */
function headPoints(x: number, y: number, angle: number): string {
  const bx = x - HEAD * Math.cos(angle);
  const by = y - HEAD * Math.sin(angle);
  const px = -Math.sin(angle) * (HEAD / 2);
  const py = Math.cos(angle) * (HEAD / 2);
  return `${x},${y} ${bx + px},${by + py} ${bx - px},${by - py}`;
}

/** A straight arrow from (x1, y) to (x2, y), head at x2. */
export function lineArrow(key: string, x1: number, x2: number, y: number): ReactNode {
  const dir = x2 >= x1 ? 1 : -1;
  return (
    <g key={key}>
      <line className="th-guide" x1={x1} y1={y} x2={x2 - dir * (HEAD - 1)} y2={y} />
      <polygon className="th-head" points={headPoints(x2, y, dir > 0 ? 0 : Math.PI)} />
    </g>
  );
}

/**
 * An arc from (x1, y) to (x2, y). `lift` is how far it rises (above y) when
 * positive and dips (below y) when negative. The head sits at x2.
 */
export function arcArrow(key: string, x1: number, x2: number, y: number, lift: number, head = true): ReactNode {
  const mx = (x1 + x2) / 2;
  const cy = y - 2 * lift;
  const angle = Math.atan2(y - cy, x2 - mx);
  const end = head ? `${x2 - Math.cos(angle) * (HEAD - 1)} ${y - Math.sin(angle) * (HEAD - 1)}` : `${x2} ${y}`;
  return (
    <g key={key}>
      <path className="th-guide" d={`M ${x1} ${y} Q ${mx} ${cy} ${end}`} fill="none" />
      {head ? <polygon className="th-head" points={headPoints(x2, y, angle)} /> : null}
    </g>
  );
}

/** A bracket over (or under) a span: a line `gap` from the keys with 6-long ticks, and its label. */
export function bracket(key: string, x1: number, x2: number, y: number, label: string, tickDown = true): ReactNode {
  const t = tickDown ? 6 : -6;
  return (
    <g key={key}>
      <path className="th-guide" d={`M ${x1} ${y + t} V ${y} H ${x2} V ${y + t}`} fill="none" />
      <text className="th-mono th-text" x={(x1 + x2) / 2} y={y - 8} textAnchor="middle" fontSize={16}>
        {label}
      </text>
    </g>
  );
}

export { textWidth };

/** A word in a picture. `quiet` is the #9a9a9a variant. */
export function word(
  key: string,
  x: number,
  y: number,
  text: string,
  opts?: { quiet?: boolean; anchor?: "start" | "middle" | "end"; bounds?: readonly [number, number] },
): ReactNode {
  // A centred word is kept inside `bounds` (the picture's width), so it never clips.
  let cx = x;
  if (opts?.bounds && (opts.anchor ?? "middle") === "middle") {
    const half = textWidth(text) / 2 + 2;
    cx = Math.min(Math.max(x, opts.bounds[0] + half), opts.bounds[1] - half);
  }
  return (
    <text key={key} className={opts?.quiet ? "th-quiet" : "th-text"} x={cx} y={y} textAnchor={opts?.anchor ?? "middle"} fontSize={14}>
      {text}
    </text>
  );
}

/** Middle C named under its key, for a picture of the keys below it. Needs a `bottom` of MIDDLE_C_ROOM. */
export function middleC(g: KeysGeometry): ReactNode {
  const key = g.keyOf(MIDDLE_C);
  if (!key) return null;
  return (
    <>
      <line className="th-guide" x1={key.cx} x2={key.cx} y1={KEY_H + 4} y2={KEY_H + 12} />
      {word("mc", key.cx, KEY_H + 26, "Middle C", { bounds: g.bounds })}
    </>
  );
}
export const MIDDLE_C_ROOM = 30;

/**
 * A bracket under a span of keys: a line at `y` with 6-long ticks reaching up
 * towards the keys. Dashed or solid, in the guide grey or a colour. Its words go
 * under it, centred, with their baseline at `y + 22`.
 */
export function underBracket(
  key: string,
  x1: number,
  x2: number,
  y: number,
  label: string,
  opts?: { dashed?: boolean; color?: string; bounds?: readonly [number, number] },
): ReactNode {
  return (
    <g key={key}>
      <path
        className="th-guide"
        d={`M ${x1} ${y - 6} V ${y} H ${x2} V ${y - 6}`}
        fill="none"
        strokeDasharray={opts?.dashed ? "5 4" : undefined}
        style={opts?.color ? { stroke: opts.color } : undefined}
      />
      {word(`${key}-w`, (x1 + x2) / 2, y + 22, label, { bounds: opts?.bounds })}
    </g>
  );
}

/** A short vertical tick joining a key to its words. */
export function tick(key: string, x: number, y1: number, y2: number): ReactNode {
  return <line key={key} className="th-guide" x1={x} y1={y1} x2={x} y2={y2} />;
}

/** The hand's glyph (teal square, amber triangle) at (x, y) top-left, `size` square. */
function handGlyph(hand: Hand, x: number, y: number, size: number): ReactNode {
  const fill = `var(--hand-${hand})`;
  return hand === "left" ? (
    <rect x={x} y={y} width={size} height={size} fill={fill} />
  ) : (
    <polygon points={`${x + size / 2},${y + size} ${x},${y} ${x + size},${y}`} fill={fill} />
  );
}

/** A hand glyph and its words, centred on `cx`, with the words' baseline at `y`. */
export function handLegend(
  key: string,
  cx: number,
  y: number,
  hand: Hand,
  text: string,
  bounds?: readonly [number, number],
  fontSize = 14,
): ReactNode {
  const size = fontSize;
  const gap = (8 * fontSize) / 14;
  const textW = textWidth(text, fontSize);
  const whole = size + gap + textW;
  // Centred on cx, then kept inside the picture.
  let x0 = cx - whole / 2;
  if (bounds) x0 = Math.min(Math.max(x0, bounds[0] + 2), bounds[1] - whole - 2);
  return (
    <g key={key}>
      {handGlyph(hand, x0, y - size + 2, size)}
      <text className="th-text" x={x0 + size + gap} y={y} fontSize={fontSize}>
        {text}
      </text>
    </g>
  );
}
