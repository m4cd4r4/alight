// Where the hero's camera stands, and where that puts each key on screen. Pure
// and three-free, unit-tested under node --test (framing.test.ts). The 3D scene
// takes its camera from here, and HeroStatic uses the same numbers to lay its
// lit keys over the still render, so the two always agree.
//
// `welcome` runs from 0 to 1. At 0 the camera looks along the keys from low
// down. At 1 a MIDI keyboard is connected: the camera has risen, so the keys
// tip towards the player and show more of their length. It stays well short of
// a top-down view, which loses the glass.

/** Key sizes in white-key widths. */
export const WHITE = { w: 0.93, h: 0.72, d: 4.4 };
export const BLACK = { w: 0.52, h: 0.5, d: 2.7 };
/** Height of a black key's centre above a white key's. */
export const BLACK_Y = WHITE.h / 2 + BLACK.h / 2 - 0.12;
/** A black key starts at the back of the white ones. */
export const BLACK_Z = -WHITE.d / 2 + BLACK.d / 2;

/** Time the keys take to tip towards the player, or back. */
export const WELCOME_MS = 1700;

export interface Framing {
  /** Vertical field of view in degrees. */
  fov: number;
  /** Camera position (x is always 0). */
  y: number;
  z: number;
  /** The camera looks at (0, lookY, 0). */
  lookY: number;
}

export type Point = [number, number];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Slow away, slow to settle. */
export function easeWelcome(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Fit the keyboard (`span` white keys) to a band of this width / height, with
 * dark space above it for the headline.
 */
export function framing(aspect: number, span: number, welcome = 0): Framing {
  const narrow = aspect < 1.8;
  const fov = narrow ? 18 : 13;
  const halfV = Math.tan(rad(fov / 2));
  const fill = narrow ? 0.98 : mix(1.02, 1, welcome);
  const dist = ((span / 2) * fill) / (halfV * aspect) + WHITE.d / 2;
  const elev = rad(mix(narrow ? 12 : 9, narrow ? 24 : 22, welcome));
  return {
    fov,
    y: Math.sin(elev) * dist,
    z: Math.cos(elev) * dist,
    lookY: halfV * dist * mix(0.42, 0.4, welcome),
  };
}

/** A point in the scene as fractions of the band: 0,0 is the top left, 1,1 the bottom right. */
export function project([x, y, z]: [number, number, number], f: Framing, aspect: number): Point {
  const len = Math.hypot(f.lookY - f.y, f.z);
  const fy = (f.lookY - f.y) / len;
  const fz = -f.z / len;
  const depth = (y - f.y) * fy + (z - f.z) * fz;
  const up = (y - f.y) * -fz + (z - f.z) * fy;
  const halfV = Math.tan(rad(f.fov / 2));
  return [0.5 + x / (2 * depth * halfV * aspect), 0.5 - up / (2 * depth * halfV)];
}

/** The outline of a key on screen: the hull of its box's eight corners. */
export function keyOutline(key: { x: number; black: boolean }, span: number, f: Framing, aspect: number): Point[] {
  const size = key.black ? BLACK : WHITE;
  const at = { x: key.x - span / 2, y: key.black ? BLACK_Y : 0, z: key.black ? BLACK_Z : 0 };
  const corners: Point[] = [];
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (const k of [-1, 1]) {
        corners.push(project([at.x + (i * size.w) / 2, at.y + (j * size.h) / 2, at.z + (k * size.d) / 2], f, aspect));
      }
    }
  }
  return hull(corners);
}

/** Convex hull, by Andrew's monotone chain. */
function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}
