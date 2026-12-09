// Knob - rotary control with a 270-degree accent value arc (DESIGN-LANGUAGE.md
// #2). Drag vertically (up = more); also arrow-key focusable for accessibility.
// Large hit area (>=72px). Value maths lives in knob-math.ts; this is the glue.

import { useRef } from "react";
import {
  KNOB_START,
  KNOB_SWEEP,
  arcAngle,
  describeArc,
  fractionOf,
  quantize,
  valueFromDrag,
  type KnobRange,
} from "./knob-math.ts";

interface KnobProps extends KnobRange {
  value: number;
  onChange: (value: number) => void;
  label: string;
  /** Formats the mono readout under the knob; defaults to the raw value. */
  format?: (value: number) => string;
}

const SIZE = 72;
const CENTER = SIZE / 2;
const RADIUS = 28;

export function Knob({ value, onChange, label, min, max, step, format }: KnobProps) {
  const range: KnobRange = { min, max, step };
  const drag = useRef<{ startY: number; startValue: number } | null>(null);

  const frac = fractionOf(value, range);
  const trackPath = describeArc(CENTER, CENTER, RADIUS, KNOB_START, KNOB_START + KNOB_SWEEP);
  // A zero-length arc (frac 0) renders nothing, which is correct - no fill yet.
  const valuePath =
    frac > 0 ? describeArc(CENTER, CENTER, RADIUS, KNOB_START, arcAngle(frac)) : "";
  const pointerAngle = arcAngle(frac);
  const readout = format ? format(value) : String(value);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const big = step * 10;
    let next: number | null = null;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") next = value + (e.shiftKey ? big : step);
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft")
      next = value - (e.shiftKey ? big : step);
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next !== null) {
      e.preventDefault();
      onChange(quantize(next, range));
    }
  };

  return (
    <div className="v2-knob">
      <span className="v2-knob-label">{label}</span>
      <div
        className="v2-knob-dial"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={readout}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          // Capture on the dial (currentTarget), never a child - the value-arc
          // <path> unmounts at frac 0, and capturing it would strand the drag.
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { startY: e.clientY, startValue: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dy = e.clientY - drag.current.startY;
          onChange(valueFromDrag(drag.current.startValue, dy, range));
        }}
        onPointerUp={(e) => {
          drag.current = null;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <path className="v2-knob-track" d={trackPath} />
          {valuePath ? <path className="v2-knob-arc" d={valuePath} /> : null}
          <line
            className="v2-knob-pointer"
            x1={CENTER}
            y1={CENTER}
            x2={CENTER}
            y2={CENTER - RADIUS + 6}
            transform={`rotate(${pointerAngle} ${CENTER} ${CENTER})`}
          />
        </svg>
      </div>
      <span className="v2-knob-value">{readout}</span>
    </div>
  );
}
