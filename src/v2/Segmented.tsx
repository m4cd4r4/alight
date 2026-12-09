// Segmented control - the `Computer keyboard | MIDI input` toggle
// (DESIGN-LANGUAGE.md #4). A pill container; the active segment is raised
// lighter and carries the accent. Controlled. Uses a radiogroup so arrow keys
// move between segments and screen readers announce the selection.

import { useRef } from "react";

export interface Segment<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible group name. */
  label: string;
}

export function Segmented<T extends string>({
  segments,
  value,
  onChange,
  label,
}: SegmentedProps<T>) {
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});

  const move = (dir: 1 | -1) => {
    const i = segments.findIndex((s) => s.value === value);
    const next = segments[(i + dir + segments.length) % segments.length];
    onChange(next.value);
    // Focus follows selection per the radiogroup pattern; otherwise the ring
    // strands on the old (now tabIndex -1) segment.
    btns.current[next.value]?.focus();
  };

  return (
    <div className="v2-segmented" role="radiogroup" aria-label={label}>
      {segments.map((seg) => {
        const active = seg.value === value;
        return (
          <button
            key={seg.value}
            ref={(el) => {
              btns.current[seg.value] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            className="v2-segment"
            data-active={active || undefined}
            onClick={() => onChange(seg.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(-1);
              }
            }}
          >
            {seg.label}
          </button>
        );
      })}
    </div>
  );
}
