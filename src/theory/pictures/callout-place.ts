// Callouts on a picture of Play's staff: a short word in a band above or below
// the staff, joined by a leader line to the thing it names. This is the layout
// maths only (React-free, callout-place.test.ts): where each word sits so that no
// two touch and none leaves the picture, and where its leader starts and ends.
//
// A leader starts under (or over) its word, at the target's x where the word is
// there and at the nearest point of the word where it is not, and ends GAP px
// short of the target so it stops at the target's edge. Words are placed in
// target order, so two leaders on one side never cross.

import { textWidth } from "../kit/text-model.ts";

/** Where a callout points, px from the picture's top left. `x2` makes it a span (a brace). */
export interface Target {
  x: number;
  y: number;
  x2?: number;
}

export interface Item {
  text: string;
  side: "top" | "bottom";
  t: Target;
}

export interface Placed extends Item {
  /** Left edge and width of the word. */
  x: number;
  w: number;
  /** Baseline of the word. */
  labelY: number;
  leader: { x1: number; y1: number; x2: number; y2: number };
}

/** Clear space kept between two words, and between a leader's end and its target. */
export const WORD_GAP = 24;
export const END_GAP = 3;
/** Baseline of a top word, and distance of a bottom word's baseline from the picture's foot. */
export const TOP_Y = 16;
export const BOTTOM_INSET = 10;
/** A leader keeps this far in from the ends of its word. */
const INSET = 6;

/** Left edges for words that want to be centred on `mids`, kept `gap` apart and inside [0, width]. */
export function spread(mids: readonly number[], widths: readonly number[], width: number, gap = WORD_GAP): number[] {
  const xs = mids.map((m, i) => Math.min(Math.max(m - widths[i] / 2, 0), Math.max(0, width - widths[i])));
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let i = 0; i + 1 < xs.length; i++) {
      const over = xs[i] + widths[i] + gap - xs[i + 1];
      if (over > 1e-6) {
        xs[i] -= over / 2;
        xs[i + 1] += over / 2;
        moved = true;
      }
    }
    for (let i = 0; i < xs.length; i++) xs[i] = Math.min(Math.max(xs[i], 0), Math.max(0, width - widths[i]));
    if (!moved) break;
  }
  return xs;
}

const midOf = (t: Target) => (t.x2 !== undefined ? (t.x + t.x2) / 2 : t.x);

/** Place every callout of a picture `width` by `height` px. */
export function placeCallouts(items: readonly Item[], width: number, height: number): Placed[] {
  const out: Placed[] = [];
  for (const side of ["top", "bottom"] as const) {
    const row = items.filter((i) => i.side === side).sort((a, b) => midOf(a.t) - midOf(b.t));
    const widths = row.map((i) => textWidth(i.text));
    const xs = spread(row.map((i) => midOf(i.t)), widths, width);
    row.forEach((item, k) => {
      const labelY = side === "top" ? TOP_Y : height - BOTTOM_INSET;
      const mid = midOf(item.t);
      const x1 = Math.min(Math.max(mid, xs[k] + INSET), xs[k] + widths[k] - INSET);
      const span = item.t.x2 !== undefined;
      out.push({
        ...item,
        x: xs[k],
        w: widths[k],
        labelY,
        leader: {
          x1,
          y1: side === "top" ? labelY + 6 : labelY - 14,
          x2: mid,
          // A brace is drawn at its target's y; anything else stops short of its edge.
          y2: span ? item.t.y : side === "top" ? item.t.y - END_GAP : item.t.y + END_GAP,
        },
      });
    });
  }
  return out;
}

/** True when two segments cross (touching ends count). */
export function segmentsCross(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number },
): boolean {
  const d = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d1 = d(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1);
  const d2 = d(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);
  const d3 = d(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1);
  const d4 = d(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
  if (d1 === 0 && d2 === 0 && d3 === 0 && d4 === 0) {
    // On one line: they meet only where their spans overlap.
    const overlap = (p1: number, p2: number, q1: number, q2: number) =>
      Math.min(Math.max(p1, p2), Math.max(q1, q2)) >= Math.max(Math.min(p1, p2), Math.min(q1, q2));
    return overlap(a.x1, a.x2, b.x1, b.x2) && overlap(a.y1, a.y2, b.y1, b.y2);
  }
  return d1 * d2 <= 0 && d3 * d4 <= 0;
}

/** True when a segment passes through a rectangle (a leader through a note head or a word). */
export function segmentHitsRect(
  s: { x1: number; y1: number; x2: number; y2: number },
  r: { x: number; y: number; w: number; h: number },
): boolean {
  const inside = (x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (inside(s.x1, s.y1) || inside(s.x2, s.y2)) return true;
  const edges = [
    { x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y },
    { x1: r.x + r.w, y1: r.y, x2: r.x + r.w, y2: r.y + r.h },
    { x1: r.x, y1: r.y + r.h, x2: r.x + r.w, y2: r.y + r.h },
    { x1: r.x, y1: r.y, x2: r.x, y2: r.y + r.h },
  ];
  return edges.some((e) => segmentsCross(s, e));
}
