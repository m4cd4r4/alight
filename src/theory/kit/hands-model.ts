// Kit H (hands): the geometry of the hand drawing, to the sizes of docs/theory/
// PAGES.md. A hand is seen from above with its fingers pointing up the picture,
// as a player sees their own hands on the keys: a palm 120 by 110 (corner 36),
// four capsules 26 wide rising from its top (pointer 92, middle 104, ring 94,
// pinky 72 long), and a thumb capsule 30 by 70 turned 40 degrees outward from
// the lower inner corner. The right hand has its thumb on the left, the left hand
// on the right, so the two thumbs point towards each other. Coordinates are those
// of a hand whose palm's top-left corner is (0, 0); fingers rise to negative y.
// React-free (hands-model.test.ts).

import type { Hand } from "../../hero/keys.ts";

export const PALM_W = 120;
export const PALM_H = 110;
export const PALM_R = 36;
export const FINGER_W = 26;
/** How far a finger capsule runs down into the palm (hidden under the palm's own fill). */
export const FINGER_ROOT = 30;
export const THUMB_W = 30;
export const THUMB_LEN = 70;
export const THUMB_TURN = 40;
export const BADGE_R = 15;
export const STROKE = 3;

/** Finger numbers 2 to 5 (pointer, middle, ring, pinky) and how long each is. */
export const FINGER_LEN: Readonly<Record<number, number>> = { 2: 92, 3: 104, 4: 94, 5: 72 };

/** Where the thumb capsule's base end starts, in the right hand's coordinates. */
const THUMB_BASE = { x: 14, y: 86 };

export interface FingerShape {
  n: number;
  /** Left edge of the capsule and its top (y is negative), width, and length including the part in the palm. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HandGeometry {
  hand: Hand;
  palm: { x: number; y: number; w: number; h: number; r: number };
  fingers: readonly FingerShape[];
  thumb: { baseX: number; baseY: number; angle: number; w: number; len: number };
  /** Centre of the numbered badge on each fingertip, finger number to point. */
  badges: Readonly<Record<number, { x: number; y: number }>>;
  /** Everything the drawing covers, stroke included. */
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/** The right hand's geometry; the left hand is its mirror in the palm's centre line. */
export function handGeometry(hand: Hand): HandGeometry {
  const flip = hand === "left";
  const mx = (x: number) => (flip ? PALM_W - x : x);

  // Four fingers spread evenly across the palm's width, pointer first.
  const gap = (PALM_W - 4 * FINGER_W) / 3;
  const fingers: FingerShape[] = [2, 3, 4, 5].map((n, i) => {
    const left = i * (FINGER_W + gap);
    const len = FINGER_LEN[n];
    return { n, x: flip ? PALM_W - left - FINGER_W : left, y: -len, w: FINGER_W, h: len + FINGER_ROOT };
  });

  // The thumb: a capsule starting at THUMB_BASE and leaning 40 degrees out (up and to the thumb's side).
  const turn = (THUMB_TURN * Math.PI) / 180;
  const dir = { x: -Math.sin(turn), y: -Math.cos(turn) };
  const along = (d: number) => ({ x: mx(THUMB_BASE.x + dir.x * d), y: THUMB_BASE.y + dir.y * d });
  const badges: Record<number, { x: number; y: number }> = {
    // The badge sits on the thumb's end cap.
    1: along(THUMB_LEN - BADGE_R),
  };
  for (const f of fingers) badges[f.n] = { x: f.x + f.w / 2, y: f.y + BADGE_R };

  // The thumb's two end caps are circles THUMB_W / 2 in radius.
  const baseCap = along(THUMB_W / 2);
  const endCap = badges[1];
  const lefts = [0, ...fingers.map((f) => f.x), baseCap.x - THUMB_W / 2, endCap.x - THUMB_W / 2];
  const rights = [PALM_W, ...fingers.map((f) => f.x + f.w), baseCap.x + THUMB_W / 2, endCap.x + THUMB_W / 2];
  const x0 = Math.min(...lefts) - STROKE;
  const x1 = Math.max(...rights) + STROKE;
  return {
    hand,
    palm: { x: 0, y: 0, w: PALM_W, h: PALM_H, r: PALM_R },
    fingers,
    thumb: { baseX: mx(THUMB_BASE.x), baseY: THUMB_BASE.y, angle: flip ? THUMB_TURN : -THUMB_TURN, w: THUMB_W, len: THUMB_LEN },
    badges,
    bbox: { x0, y0: -FINGER_LEN[3] - STROKE, x1, y1: PALM_H + STROKE },
  };
}

/** The hand's width and height, stroke included. */
export function handSize(hand: Hand): { w: number; h: number } {
  const b = handGeometry(hand).bbox;
  return { w: b.x1 - b.x0, h: b.y1 - b.y0 };
}

/** The finger that plays each key of a five-finger position, low key first. */
export const FINGERS_UP: readonly number[] = [1, 2, 3, 4, 5];
export const FINGERS_LEFT: readonly number[] = [5, 4, 3, 2, 1];
