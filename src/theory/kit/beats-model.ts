// Kit B (beat row): the pure layout behind Theory's rhythm pictures. One cell
// per beat, 56 wide; a gap of 16 (with a hairline) between bars; a note pill
// is (beats x cell) - 8 wide and 28 tall. React-free (beats-model.test.ts).

import type { Label } from "./text-model.ts";

export const CELL = 56;
export const BAR_GAP = 16;
export const BEAT_R = 12;
export const BIG_R = 16;
export const PILL_H = 28;
export const PILL_INSET = 4;

export interface BeatsGrid {
  barLen: number;
  cell: number;
  gap: number;
}

export const grid = (barLen = 4, cell = CELL, gap = BAR_GAP): BeatsGrid => ({ barLen, cell, gap });

/** Left edge of a beat (a fraction is part-way across its cell), px. */
export function beatLeft(beat: number, { barLen, cell, gap }: BeatsGrid): number {
  const bar = Math.floor(beat / barLen + 1e-9);
  return bar * (barLen * cell + gap) + (beat - bar * barLen) * cell;
}

/** Horizontal centre of beat `i` (0-based), px. */
export function beatCentre(i: number, g: BeatsGrid): number {
  return beatLeft(i, g) + g.cell / 2;
}

/** Width of a row of `beats` beats. */
export function rowWidth(beats: number, { barLen, cell, gap }: BeatsGrid): number {
  const bars = Math.max(1, Math.ceil(beats / barLen - 1e-9));
  return beats * cell + (bars - 1) * gap;
}

/** A pill that starts at `start` beats and lasts `len`: its left edge and width. */
export function pillBox(start: number, len: number, g: BeatsGrid): { x: number; width: number } {
  return { x: beatLeft(start, g) + PILL_INSET, width: len * g.cell - 2 * PILL_INSET };
}

/** The x of the boundary hairline after bar `bar` (0-based), px. */
export function barBoundary(bar: number, { barLen, cell, gap }: BeatsGrid): number {
  return (bar + 1) * (barLen * cell) + bar * gap + gap / 2;
}

export const WORD_ROW = 22;
export const STACK_GAP = 4;
export const SYL_ROW = 24;

export interface RowShape {
  /** Words above the pills (or above a bar). */
  words: boolean;
  /** Rows of pills (more than one when pills stack over a beat). */
  stackRows: number;
  /** Syllables under the pills. */
  syllables: boolean;
  numbers?: boolean;
  bigFirst?: boolean;
}

/** The vertical layout of one row of beats, from the row's own top (0): pills, circles, count numbers, foot. */
export function beatsMetrics(s: RowShape) {
  const wordRow = s.words ? WORD_ROW : 0;
  const pillRow = s.stackRows > 0 ? s.stackRows * PILL_H + (s.stackRows - 1) * STACK_GAP : 0;
  const sylRow = s.syllables ? SYL_ROW : 0;
  const pillTop = wordRow;
  const cy = pillTop + pillRow + (pillRow ? sylRow + 8 : 0) + BIG_R + 2;
  const countY = cy + (s.bigFirst ? 34 : 30);
  const height = s.numbers ? countY + 8 : cy + BIG_R + 4;
  return { wordRow, pillRow, pillTop, cy, countY, height };
}

/** A note pill in a row of beats. */
export interface Pill {
  /** Start, in beats from the row's first beat (0.5 is half-way across the second cell). */
  start: number;
  /** Length in beats. */
  len: number;
  /** Letter inside the pill. */
  text?: string;
  /** Word above the pill. */
  above?: string;
  /** Where `above` sits: from the pill's left edge (default), or centred over the pill. */
  aboveAnchor?: "start" | "middle";
  /** Syllable under the pill, centred. */
  below?: string;
  /** Stack row, 0 = nearest the beats (default); pills stacked over one beat use 0, 1, 2. */
  row?: number;
  /** Brightened, while its note sounds. */
  lit?: boolean;
}

/** The words a row of pills carries, with where they start (anchored as drawn). Pills x are relative to the row. */
export function pillLabels(pills: readonly Pill[], g: BeatsGrid): { below: Label[]; above: Label[] } {
  const below: Label[] = [];
  const above: Label[] = [];
  for (const p of pills) {
    const box = pillBox(p.start, p.len, g);
    if (p.below) below.push({ text: p.below, x: box.x + box.width / 2, anchor: "middle" });
    if (p.above) {
      const middle = p.aboveAnchor === "middle";
      above.push({ text: p.above, x: middle ? box.x + box.width / 2 : box.x, anchor: middle ? "middle" : "start" });
    }
  }
  return { below, above };
}
