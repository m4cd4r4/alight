// Where the words sit in the two small staff pictures (staff.lines, staff.hands),
// at the wide size (a 16px line gap, picture 360 wide) and the narrow size (12px
// gap, 270 wide). Positions are px at the size being drawn, so the words keep
// their 14px size and the notes are spaced to give them room. React-free
// (staff-labels.test.ts checks every word stays inside the picture).

import type { Label } from "../kit/text-model.ts";

/** Picture width at each size: 360 at the 16px gap, 270 at the 12px gap. */
export const staffWidth = (narrow: boolean) => (narrow ? 270 : 360);

export interface LinesModel {
  width: number;
  /** The two notes, G4 on a line and A4 in a space, with the words under each. */
  spots: readonly { note: string; x: number; label: Label }[];
}

/** staff.lines: notes at x 130 and 230 of 360; on a phone they sit 110 apart so "on a line" and "in a space" never touch. */
export function linesModel(narrow: boolean): LinesModel {
  const width = staffWidth(narrow);
  const spacing = narrow ? 110 : 100;
  const mid = width / 2;
  return {
    width,
    spots: [
      { note: "G4", x: mid - spacing / 2, label: { text: "on a line", x: mid - spacing / 2 } },
      { note: "A4", x: mid + spacing / 2, label: { text: "in a space", x: mid + spacing / 2 } },
    ],
  };
}

export interface HandsModel {
  width: number;
  /** Where the staff lines end, and the x of the note on each staff. */
  x1: number;
  noteX: number;
  labels: readonly Label[];
}

/** staff.hands: the words sit to the right of the staff lines and end inside the picture. */
export function handsModel(narrow: boolean): HandsModel {
  const width = staffWidth(narrow);
  const x1 = narrow ? 170 : 250;
  const noteX = narrow ? 115 : 200;
  const labelX = x1 + 10;
  return {
    width,
    x1,
    noteX,
    labels: [
      { text: "right hand", x: labelX, anchor: "start" },
      { text: "left hand", x: labelX, anchor: "start" },
    ],
  };
}
