// Pure math for the Knob primitive (docs/v2/DESIGN-LANGUAGE.md #2). Kept out of
// the component so the value/angle/arc logic is unit-testable without a DOM.

export interface KnobRange {
  min: number;
  max: number;
  /** Smallest change; drives arrow-key steps and drag quantisation. */
  step: number;
}

export function clampValue(value: number, { min, max }: KnobRange): number {
  return Math.min(max, Math.max(min, value));
}

/** Round to the nearest step off `min`, then clamp. Avoids float drift. */
export function quantize(value: number, range: KnobRange): number {
  const { min, step } = range;
  const snapped = min + Math.round((value - min) / step) * step;
  // Re-round to the step's own precision so 0.1-steps don't accrue 0.30000004.
  const decimals = (String(step).split(".")[1] ?? "").length;
  return clampValue(Number(snapped.toFixed(decimals)), range);
}

/** 0..1 position of `value` within the range (0 at min, 1 at max), clamped. */
export function fractionOf(value: number, { min, max }: KnobRange): number {
  if (max === min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/**
 * New value from a vertical drag. Dragging UP (negative dy) increases, matching
 * every DAW knob. `pxPerFull` is the travel to sweep the whole range once.
 */
export function valueFromDrag(
  startValue: number,
  dyPx: number,
  range: KnobRange,
  pxPerFull = 200,
): number {
  const span = range.max - range.min;
  const delta = (-dyPx / pxPerFull) * span;
  return quantize(startValue + delta, range);
}

/** The 270-degree sweep runs from -135deg (min) to +135deg (max), 90deg gap at the bottom. */
export const KNOB_SWEEP = 270;
export const KNOB_START = -135;

/** Degrees for a 0..1 fraction along the arc. */
export function arcAngle(fraction: number, sweep = KNOB_SWEEP, start = KNOB_START): number {
  return start + Math.min(1, Math.max(0, fraction)) * sweep;
}

/** Cartesian point on a circle for an angle measured clockwise from 12 o'clock. */
export function polarPoint(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number,
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** SVG arc path between two angles (clockwise), for the knob's track/value arcs. */
export function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarPoint(cx, cy, r, endAngle);
  const end = polarPoint(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}
