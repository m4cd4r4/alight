// Kit S (staff): the pure geometry behind Theory's staff pictures. Sizes are in
// line gaps, written g (16px, or 12px under 640px). Note positions come from
// noteY() in src/music/staff.ts, the same numbers Play's staff uses, so a
// picture cannot drift from the app. Everything is measured in g from the top
// line of the upper staff (F5), downwards. React-free (staff-model.test.ts).

import { BASS_TOP_Y, ledgerYs, LINE_GAP, noteY, TREBLE_TOP_Y, type Clef } from "../../music/staff.ts";

export type { Clef };

/** One g in picture px: 16 wide, 12 under 640px of column width. */
export const GAP_WIDE = 16;
export const GAP_NARROW = 12;
export const gapFor = (narrow: boolean) => (narrow ? GAP_NARROW : GAP_WIDE);

/** Lines of the upper and lower staff, low to high. */
export const UPPER_LINES = ["E4", "G4", "B4", "D5", "F5"] as const;
export const LOWER_LINES = ["G2", "B2", "D3", "F3", "A3"] as const;

/** Top and bottom line of each staff, in g. The two staffs are 5g apart. */
export const UPPER_TOP = 0;
export const UPPER_BOTTOM = 4;
export const LOWER_TOP = (BASS_TOP_Y - TREBLE_TOP_Y) / LINE_GAP;
export const LOWER_BOTTOM = LOWER_TOP + 4;

/** Where a note sits, in g below the upper staff's top line. */
export function noteG(note: string, clef: Clef): number {
  return (noteY(note, clef) - TREBLE_TOP_Y) / LINE_GAP;
}

/** The ledger lines a note needs, in g. */
export function ledgersG(note: string, clef: Clef): number[] {
  return ledgerYs(noteY(note, clef), clef).map((y) => (y - TREBLE_TOP_Y) / LINE_GAP);
}

/** The y, in g, of a line of a staff (0 = bottom line). */
export function lineG(clef: Clef, index: number): number {
  return clef === "treble" ? UPPER_BOTTOM - index : LOWER_BOTTOM - index;
}

/** A note head's radii, in g: 0.7 by 0.5, as Play's staff draws it. */
export const HEAD_RX_G = 0.7;
export const HEAD_RY_G = 0.5;
/** Play's ring (.sn-ring) is 1g in radius. */
export const RING_G = 1;
/** A ledger line runs 1g either side of the head's centre. */
export const LEDGER_G = 1;
/** A stem runs 3.5g up from the right edge of the head. */
export const STEM_G = 3.5;
