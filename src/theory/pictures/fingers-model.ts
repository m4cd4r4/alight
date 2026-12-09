// The measurements behind the Finger numbers pictures: where each hand sits and
// where each word and guide line goes, so a test can keep every word inside its
// picture (fingers-model.test.ts). React-free; the drawing is fingers-pictures.tsx.

import { handGeometry, PALM_H } from "../kit/hands-model.ts";
import { KEY_H } from "../kit/keys-model.ts";
import { textWidth, type Label } from "../kit/text-model.ts";

export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// ---- fingers.numbers ---------------------------------------------------------------

export interface NumbersModel {
  width: number;
  height: number;
  /** The right hand's palm corner. */
  hand: { x: number; y: number };
  thumb: { label: Label; y: number; line: Line };
  pinky: { label: Label; y: number; line: Line };
}

/** One right hand, 240 wide: "thumb" under the thumb and "pinky" beside the pinky, each with a guide line. */
export function numbersModel(): NumbersModel {
  const g = handGeometry("right");
  const width = 240;
  const x = 12 - g.bbox.x0;
  const y = -g.bbox.y0 + 2;
  // The thumb's lower outer edge, half-way along it: a line drops from there to the word.
  // The thumb leans `angle` degrees; its end cap is at badges[1], its edge 15 off the centre line.
  const turn = (g.thumb.angle * Math.PI) / 180;
  const along = { x: Math.sin(turn), y: -Math.cos(turn) };
  const out = { x: -Math.cos(turn), y: -Math.sin(turn) }; // down and away from the palm
  const mid = {
    x: g.badges[1].x + 15 * out.x - 20 * along.x,
    y: g.badges[1].y + 15 * out.y - 20 * along.y,
  };
  const thumbX = x + mid.x;
  const wordY = y + PALM_H + 30;
  const pinky = g.fingers.find((f) => f.n === 5)!;
  const pinkyMid = y + pinky.y + 40;
  return {
    width,
    height: wordY + 12,
    hand: { x, y },
    thumb: {
      label: { text: "thumb", x: thumbX, anchor: "middle" },
      y: wordY,
      line: { x1: thumbX, y1: y + mid.y + 1, x2: thumbX, y2: wordY - 16 },
    },
    pinky: {
      label: { text: "pinky", x: x + pinky.x + pinky.w + 20, anchor: "start" },
      y: pinkyMid + 5,
      line: { x1: x + pinky.x + pinky.w + 5, y1: pinkyMid, x2: x + pinky.x + pinky.w + 14, y2: pinkyMid },
    },
  };
}

// ---- fingers.both-hands ------------------------------------------------------------

export interface BothModel {
  width: number;
  height: number;
  left: { x: number; y: number; centre: number };
  right: { x: number; y: number; centre: number };
  /** Baseline of the legends under the hands. */
  legendY: number;
}

/** Two hands side by side, their outlines 40 apart, thumbs towards each other. */
export function bothModel(): BothModel {
  const L = handGeometry("left").bbox;
  const R = handGeometry("right").bbox;
  const pad = 8;
  const y = -R.y0 + 2;
  const leftX = pad - L.x0;
  const rightX = pad + (L.x1 - L.x0) + 40 - R.x0;
  const width = pad + (L.x1 - L.x0) + 40 + (R.x1 - R.x0) + pad;
  const legendY = y + PALM_H + 34;
  return {
    width,
    height: legendY + 12,
    left: { x: leftX, y, centre: leftX + (L.x0 + L.x1) / 2 },
    right: { x: rightX, y, centre: rightX + (R.x0 + R.x1) / 2 },
    legendY,
  };
}

// ---- fingers.moving ----------------------------------------------------------------

export interface MovingModel {
  /** Left and right edge of each bracket, keys' own units (the picture is 600 wide). */
  cPosition: { x1: number; x2: number; y: number; label: Label; labelY: number };
  gPosition: { x1: number; x2: number; y: number; label: Label; labelY: number };
  /** The curved arrow from the first bracket to the second. */
  arrow: { x1: number; x2: number; y: number };
}

/** Keys C4 to E5 (15 white keys, 40 apart): C4 to G4 is C position, G4 to D5 is G position. */
export function movingModel(): MovingModel {
  const edge = (i: number) => i * 40 + 20; // centre of white key i
  const half = 18.5;
  const c = { x1: edge(0) - half, x2: edge(4) + half };
  const g = { x1: edge(4) - half, x2: edge(8) + half };
  const cY = KEY_H + 10;
  const gY = KEY_H + 26;
  const mid = (a: { x1: number; x2: number }) => (a.x1 + a.x2) / 2;
  return {
    cPosition: { ...c, y: cY, label: { text: "C position", x: mid(c), anchor: "middle" }, labelY: cY + 22 },
    gPosition: { ...g, y: gY, label: { text: "G position", x: mid(g), anchor: "middle" }, labelY: gY + 22 },
    arrow: { x1: mid(c) + textWidth("C position") / 2 + 8, x2: g.x1 + 50, y: KEY_H + 36 },
  };
}

// ---- fingers.where -----------------------------------------------------------------

export interface WhereStaffModel {
  /** Picture width (160 at the 16px gap, 120 at 12px) and the line gap. */
  width: number;
  g: number;
  noteX: number;
  /** Where the ring ends below the note, and where the number's foot is. */
  ringBottom: number;
  label: Label;
  labelY: number;
  /** The leader from the number down to the word. */
  leader: Line;
  /** Room kept under the staff's bottom line, in g. */
  padBottom: number;
}

/** The staff panel: E4 ringed with its finger number, and "finger number" well below with a leader up to it. */
export function whereStaffModel(narrow: boolean): WhereStaffModel {
  const g = narrow ? 12 : 16;
  const k = g / 16;
  const noteX = 56 * k;
  const numberX = noteX + 1.7 * g;
  const numberFoot = 4 * g + 0.37 * g;
  const labelY = 8.2 * g;
  return {
    width: 160 * k,
    g,
    noteX,
    ringBottom: 5 * g,
    label: { text: "finger number", x: numberX, anchor: "middle" },
    labelY,
    leader: { x1: numberX, y1: numberFoot + 3, x2: numberX, y2: labelY - 16 },
    padBottom: 4.6,
  };
}

// ---- fingers.shape -----------------------------------------------------------------

export const SHAPE_W = 320;
export const SHAPE_H = 150;

export interface ShapeWord {
  label: Label;
  y: number;
  line: Line;
}

/** A hand from the side: three words, each with a guide line to the thing it names. */
export function shapeModel(): readonly ShapeWord[] {
  return [
    { label: { text: "loose wrist", x: 22, anchor: "start" }, y: 28, line: { x1: 66, y1: 36, x2: 86, y2: 53 } },
    { label: { text: "curved", x: 240, anchor: "start" }, y: 38, line: { x1: 248, y1: 44, x2: 208, y2: 62 } },
    { label: { text: "fingertip", x: 242, anchor: "start" }, y: 86, line: { x1: 244, y1: 80, x2: 220, y2: 104 } },
  ];
}
