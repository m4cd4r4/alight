// Kit text: how wide a word is in a picture, and whether it fits. React-free, so
// the picture models and their tests (node --test) can use it.

/**
 * Atkinson Hyperlegible is wide (about 0.55em on average, more for h, m and w), so
 * the estimate errs high: a label placed with it never clips, and two labels placed
 * with it never touch.
 */
export const CHAR_W = 8;

/** Estimated width of a word at `size` px (the kit's text is 14). */
export function textWidth(text: string, size = 14): number {
  return (text.length * CHAR_W * size) / 14;
}

/** A word in a picture, for models and tests: where it starts and how it is anchored. */
export interface Label {
  text: string;
  x: number;
  anchor?: "start" | "middle" | "end";
  size?: number;
}

/** The x range a label covers, estimated. */
export function labelSpan(l: Label): [number, number] {
  const w = textWidth(l.text, l.size ?? 14);
  const a = l.anchor ?? "middle";
  const x0 = a === "start" ? l.x : a === "end" ? l.x - w : l.x - w / 2;
  return [x0, x0 + w];
}

/** True when the label sits inside [lo, hi]. */
export function labelFits(l: Label, lo: number, hi: number): boolean {
  const [a, b] = labelSpan(l);
  return a >= lo - 1e-9 && b <= hi + 1e-9;
}

/** The smallest gap between neighbouring labels on one row, left to right (Infinity for under two). */
export function minGap(labels: readonly Label[]): number {
  const spans = labels.map(labelSpan).sort((a, b) => a[0] - b[0]);
  let gap = Infinity;
  for (let i = 0; i + 1 < spans.length; i++) gap = Math.min(gap, spans[i + 1][0] - spans[i][1]);
  return gap;
}
