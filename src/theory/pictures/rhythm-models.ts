// The measurements behind two rhythm pictures, so their words and glyphs can be
// checked without a browser (rhythm-models.test.ts): rhythm.lengths (four note
// shapes, each beside its beat row) and rhythm.long-short (two tunes as pills).
// React-free; the drawing is rhythm-lengths.tsx and rhythm-pictures.tsx.

import { beatsMetrics, grid, pillLabels, rowWidth, type Pill } from "../kit/beats-model.ts";
import { textWidth, type Label } from "../kit/text-model.ts";

// ---- rhythm.lengths ----------------------------------------------------------------

export const G = 16;
const ROW_H = 80;
const SHAPE_W = 80;
const COL_GAP = 12;
const BEATS_W = 224;
/** The beat row starts this far below the top of its row. */
const BEAT_TOP = 6;
/** A head is 0.5g tall and tilted 18 degrees: its box is this tall, half above and half below its centre. */
export const HEAD_BOX = 17;
export const STEM_LEN = 3.5 * G;

export interface LengthRow {
  words: string;
  /** x offsets of the heads from the shape column's centre. */
  heads: readonly number[];
  open: boolean;
  stem: boolean;
  beam?: boolean;
  pills: readonly Pill[];
}

export const LENGTH_ROWS: readonly LengthRow[] = [
  { words: "4 beats", heads: [0], open: true, stem: false, pills: [{ start: 0, len: 4 }] },
  { words: "2 beats", heads: [0], open: true, stem: true, pills: [{ start: 0, len: 2 }] },
  { words: "1 beat", heads: [0], open: false, stem: true, pills: [{ start: 0, len: 1 }] },
  {
    words: "half a beat each",
    heads: [-22, 22],
    open: false,
    stem: true,
    beam: true,
    pills: [
      { start: 0, len: 0.5 },
      { start: 0.5, len: 0.5 },
    ],
  },
];

export interface LengthsLayout {
  width: number;
  height: number;
  beatsX: number;
  wordsX: number;
  rowH: number;
  shapeW: number;
  rows: readonly {
    top: number;
    /** The beat row's own measurements, from `top + BEAT_TOP`. */
    beatsTop: number;
    pillTop: number;
    dotsY: number;
    /** Centre of the pill-and-dots block, and where the glyph's head sits so that glyph and block share a centre. */
    centre: number;
    headY: number;
    words: Label;
    wordsY: number;
  }[];
}

/**
 * Three columns: the shape, a four-beat row with its pills, and the words. Each
 * glyph (head, stem and beam) is centred on its own beat row (pill and dots as one
 * block), so the shape reads as belonging to that row and no other.
 */
export function lengthsLayout(): LengthsLayout {
  const beatsX = SHAPE_W + COL_GAP;
  const wordsX = beatsX + BEATS_W + COL_GAP;
  const widest = Math.max(...LENGTH_ROWS.map((r) => textWidth(r.words)));
  const m = beatsMetrics({ words: false, stackRows: 1, syllables: false });
  const blockH = m.cy + 12 - m.pillTop; // pill top to the foot of the dots (beat radius 12)
  const rows = LENGTH_ROWS.map((row, i) => {
    const top = i * ROW_H;
    const beatsTop = top + BEAT_TOP;
    const centre = beatsTop + m.pillTop + blockH / 2;
    // A stemmed glyph is the head plus a stem 3.5g tall above it, so its box runs from
    // STEM_LEN above the head to half a head below it; a whole note is the head alone.
    const headY = row.stem ? centre + (STEM_LEN - HEAD_BOX / 2) / 2 : centre;
    return {
      top,
      beatsTop,
      pillTop: beatsTop + m.pillTop,
      dotsY: beatsTop + m.cy,
      centre,
      headY,
      words: { text: row.words, x: wordsX, anchor: "start" as const },
      wordsY: beatsTop + m.pillTop + 19,
    };
  });
  return {
    width: wordsX + widest + 6,
    height: LENGTH_ROWS.length * ROW_H,
    beatsX,
    wordsX,
    rowH: ROW_H,
    shapeW: SHAPE_W,
    rows,
  };
}

// ---- rhythm.long-short -------------------------------------------------------------

/** Room kept on each side of the picture, so the first and last words never touch its edge. */
export const LONG_SHORT_PAD = 6;
/** Row 2 spreads its half-beat pills over wider cells so the syllables under them have room. */
const ROW2_CELL = 72;

export const TWINKLE: readonly Pill[] = [
  { start: 0, len: 1, text: "C", below: "Twin", above: "1 beat" },
  { start: 1, len: 1, text: "C", below: "kle" },
  { start: 2, len: 1, text: "G", below: "twin" },
  { start: 3, len: 1, text: "G", below: "kle" },
  { start: 4, len: 1, text: "A", below: "lit" },
  { start: 5, len: 1, text: "A", below: "tle" },
  { start: 6, len: 2, text: "G", below: "star", above: "2 beats", aboveAnchor: "middle" },
];

const BUNS_LETTERS = ["C", "C", "C", "C", "D", "D", "D", "D"];
const BUNS_WORDS = ["One", "a", "pen", "ny", "two", "a", "pen", "ny"];

export const BUNS: readonly Pill[] = BUNS_LETTERS.map((text, i) => ({
  start: i / 2,
  len: 0.5,
  text,
  below: BUNS_WORDS[i],
  above: i === 0 ? "two in one beat" : undefined,
}));

export interface TuneRow {
  title: string;
  beats: number;
  cell: number;
  pills: readonly Pill[];
  width: number;
}

export const TUNES: readonly TuneRow[] = [
  { title: "Twinkle, Twinkle, Little Star", beats: 8, cell: 56, pills: TWINKLE, width: rowWidth(8, grid(4, 56)) },
  { title: "Hot Cross Buns", beats: 4, cell: ROW2_CELL, pills: BUNS, width: rowWidth(4, grid(4, ROW2_CELL)) },
];

/** Every word of a tune row (titles, the words above the pills, the syllables under them), with its row-relative x. */
export function tuneLabels(row: TuneRow): { above: Label[]; below: Label[]; title: Label } {
  const { above, below } = pillLabels(row.pills, grid(4, row.cell));
  return { above, below, title: { text: row.title, x: 0, anchor: "start" } };
}

/** The picture's width: the wider row plus the room kept on each side. */
export const longShortWidth = () => Math.max(...TUNES.map((t) => t.width)) + 2 * LONG_SHORT_PAD;
