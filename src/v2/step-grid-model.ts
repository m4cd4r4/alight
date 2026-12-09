// Pure model for the StepGrid primitive (docs/v2/DESIGN-LANGUAGE.md #5). Paint
// by dragging: touching a cell flips it, and the drag then paints every cell it
// crosses to that same target state (paint if you started on an empty cell,
// erase if you started on a filled one). The component owns pointer capture;
// this owns the cell maths so it can be tested without a DOM.

export type Cells = readonly boolean[];

export function makeCells(count: number): boolean[] {
  return Array.from({ length: count }, () => false);
}

/** Set cell `i` to `on` (immutable; out-of-range is a no-op copy). */
export function paint(cells: Cells, i: number, on: boolean): boolean[] {
  if (i < 0 || i >= cells.length || cells[i] === on) return cells.slice();
  const next = cells.slice();
  next[i] = on;
  return next;
}

/** Flip cell `i`; returns the new array and the state it landed on (the paint target). */
export function toggle(cells: Cells, i: number): { cells: boolean[]; target: boolean } {
  const target = !cells[i];
  return { cells: paint(cells, i, target), target };
}

/**
 * A visual bar gap sits before every `groupSize`-th column (not the first).
 * Screens group in 4s (one 4/4 bar), matching the reference grid.
 */
export function isBarBoundary(col: number, groupSize = 4): boolean {
  return col > 0 && col % groupSize === 0;
}
