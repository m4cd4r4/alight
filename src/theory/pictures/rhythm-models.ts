// The measurements behind two rhythm pictures, so their words and glyphs can be
// checked without a browser (rhythm-models.test.ts): rhythm.lengths (four note
// shapes, each beside its beat row) and rhythm.long-short (two tunes as pills). Also
// what the pictures that can be heard play, and what brightens when.
// React-free; the drawing is rhythm-lengths.tsx and rhythm-pictures.tsx.

import { beatsMetrics, grid, pillLabels, rowWidth, type Pill } from "../kit/beats-model.ts";
import { textWidth, type Label } from "../kit/text-model.ts";
import type { RunSpec } from "../../lessons/course/useRun.ts";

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
  /** A dot after the head: half as long again. */
  dot?: boolean;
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

/** rhythm.dotted: the same note without a dot, and with one. */
export const DOTTED_ROWS: readonly LengthRow[] = [
  { words: "1 beat", heads: [0], open: false, stem: true, pills: [{ start: 0, len: 1 }] },
  { words: "1 and a half beats", heads: [0], open: false, stem: true, dot: true, pills: [{ start: 0, len: 1.5 }] },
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
export function lengthsLayout(lengths: readonly LengthRow[] = LENGTH_ROWS): LengthsLayout {
  const beatsX = SHAPE_W + COL_GAP;
  const wordsX = beatsX + BEATS_W + COL_GAP;
  const widest = Math.max(...lengths.map((r) => textWidth(r.words)));
  const m = beatsMetrics({ words: false, stackRows: 1, syllables: false });
  const blockH = m.cy + 12 - m.pillTop; // pill top to the foot of the dots (beat radius 12)
  const rows = lengths.map((row, i) => {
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
    height: lengths.length * ROW_H,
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

// ---- rhythm.dotted -----------------------------------------------------------------

/** London Bridge, its first two bars, as lesson 19 plays them. */
export const LONDON: TuneRow = {
  title: "London Bridge",
  beats: 8,
  cell: 62,
  width: rowWidth(8, grid(4, 62)),
  pills: [
    { start: 0, len: 1.5, text: "G", below: "Lon", above: "1½" },
    { start: 1.5, len: 0.5, text: "A", below: "don", above: "½" },
    { start: 2, len: 1, text: "G", below: "Bridge" },
    { start: 3, len: 1, text: "F", below: "is" },
    { start: 4, len: 1, text: "E", below: "fall" },
    { start: 5, len: 1, text: "F", below: "ing" },
    { start: 6, len: 2, text: "G", below: "down" },
  ],
};

// ---- What is heard -----------------------------------------------------------------

export type Score = Omit<RunSpec, "onDone">;

/** The steady beat of the page, a minute. */
const BPM = 100;
/** The letters on the pills, from Middle C up. */
const MIDI: Readonly<Record<string, number>> = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 };

const score = (beats: number, notes: Score["notes"], more: Partial<Score> = {}): Score => ({ bpm: BPM, to: beats, barLen: 4, countIn: 0, clicks: true, notes, ...more });
const notesOf = (pills: readonly Pill[], letter = "G", from = 0) => pills.map((p) => ({ start: from + p.start, len: p.len, midi: MIDI[p.text ?? letter] }));

/** A tune, with a click on every beat to hear its notes against. */
export const scoreOf = (row: TuneRow): Score => score(row.beats, notesOf(row.pills));
export const COUNTING_SCORE = score(12, []);
/** The rows from the top down, a bar each. */
export const LENGTHS_SCORE = score(4 * LENGTH_ROWS.length, LENGTH_ROWS.flatMap((r, i) => notesOf(r.pills, "G", 4 * i)));
/** Four clicks before beat 0, then four notes. */
export const COUNT_IN_SCORE = score(4, notesOf([0, 1, 2, 3].map((start) => ({ start, len: 1 }))), { countIn: 4, clicks: false });
/** Both last four seconds, as both rows are as wide. */
export const SLOW_SCORE = score(4, [], { bpm: 60 });
export const FAST_SCORE = score(8, [], { bpm: 120, barLen: 8 });

/** rhythm.note: `staff` is where the note sits, for the cards about high and low. */
export const NOTE_CARDS: readonly { word: string; staff?: string; len: number; score: Score }[] = [
  { word: "high", staff: "F5", len: 2, score: score(2, [{ start: 0, len: 2, midi: 77 }], { clicks: false }) },
  { word: "low", staff: "E4", len: 2, score: score(2, [{ start: 0, len: 2, midi: 64 }], { clicks: false }) },
  { word: "long", len: 3, score: score(3, [{ start: 0, len: 3, midi: 67 }], { clicks: false }) },
  { word: "short", len: 1, score: score(1, [{ start: 0, len: 1, midi: 67 }], { clicks: false }) },
];

/** How much of a beat its dot stays lit: 150 ms at the page's speed. */
const TICK = 0.25;

/** The beat ticking at a moment, in beats, or null between ticks. */
export function tickAt(at: number | null): number | null {
  if (at === null || at < 0) return null;
  const beat = Math.floor(at);
  return at - beat < TICK ? beat : null;
}

/** Whether a note is sounding. It ends a little early, so two alike are seen as two. */
export const soundingAt = (p: { start: number; len: number }, at: number | null): boolean => at !== null && at >= p.start && at < p.start + p.len - 0.1;
