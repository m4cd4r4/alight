// Kit H, drawing: a hand as SVG, to the sizes in hands-model.ts. The shapes (palm,
// four fingers, thumb) are drawn as one outline: first all of them stroked 6 wide
// in the hand colour, then all of them filled with the card's colour (which hides
// every inner line and the inner half of the stroke, leaving 3 outside), then all
// filled with the hand's soft colour. The numbered badges are drawn separately, at
// full size, so a picture can draw a guide line under them and make them buttons.

import type { ReactNode } from "react";
import type { Hand } from "../../hero/keys.ts";
import { BADGE_R, FINGER_W, handGeometry } from "./hands-model.ts";

/** The hand's shapes, one outline, with its palm's top-left corner at (x, y). */
export function HandShape({ hand, x, y }: { hand: Hand; x: number; y: number }): ReactNode {
  const geo = handGeometry(hand);
  const shapes = (cls: string) => (
    <g className={cls}>
      <rect x={geo.palm.x} y={geo.palm.y} width={geo.palm.w} height={geo.palm.h} rx={geo.palm.r} />
      {geo.fingers.map((f) => (
        <rect key={f.n} x={f.x} y={f.y} width={FINGER_W} height={f.h} rx={FINGER_W / 2} />
      ))}
      <rect
        x={geo.thumb.baseX - geo.thumb.w / 2}
        y={geo.thumb.baseY - geo.thumb.len}
        width={geo.thumb.w}
        height={geo.thumb.len}
        rx={geo.thumb.w / 2}
        transform={`rotate(${geo.thumb.angle} ${geo.thumb.baseX} ${geo.thumb.baseY})`}
      />
    </g>
  );
  return (
    <g className="th-hand" data-hand={hand} transform={`translate(${x} ${y})`} aria-hidden="true">
      {shapes("th-hand-line")}
      {shapes("th-hand-cover")}
      {shapes("th-hand-fill")}
    </g>
  );
}

/** Where finger `n`'s badge sits in a picture, for a hand whose palm's top-left corner is (x, y). */
export function badgeAt(hand: Hand, x: number, y: number, n: number): { x: number; y: number } {
  const b = handGeometry(hand).badges[n];
  return { x: x + b.x, y: y + b.y };
}

/** One numbered fingertip badge: a circle 15 in radius in the hand's colour, the number in its ink. */
export function Badge({ hand, cx, cy, n, scale = 1 }: { hand: Hand; cx: number; cy: number; n: number; scale?: number }): ReactNode {
  return (
    <g className="th-badge" data-hand={hand} transform={scale === 1 ? undefined : `translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
      <circle className="th-badge-disc" cx={cx} cy={cy} r={BADGE_R} />
      <text className="th-badge-n" x={cx} y={cy + 6.4} textAnchor="middle" fontSize={18}>
        {n}
      </text>
    </g>
  );
}

/** The badges of a hand, finger number to point, so a picture can draw them or wrap them in buttons. */
export function badgeList(hand: Hand, x: number, y: number): { n: number; x: number; y: number }[] {
  return [1, 2, 3, 4, 5].map((n) => ({ n, ...badgeAt(hand, x, y, n) }));
}
