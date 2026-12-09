// A plain SVG picture whose drawing may depend on the column width (narrow is
// under 640px). Beat rows, cards and hands sit in one. Like Keys and Staff it
// never grows past its natural width and shrinks with its column.

import { useRef, type ReactNode } from "react";
import { useNarrow } from "./useNarrow.ts";

export interface Drawing {
  node: ReactNode;
  width: number;
  height: number;
  /** Left edge of the viewBox (default 0). */
  x?: number;
  /** Top edge of the viewBox (default 0). */
  y?: number;
}

export function Canvas({ label, build }: { label: string; build: (narrow: boolean) => Drawing }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  const d = build(narrow);
  return (
    <div className="th-canvas" ref={wrap}>
      <svg
        className="th-canvas-svg"
        viewBox={`${d.x ?? 0} ${d.y ?? 0} ${d.width} ${d.height}`}
        style={{ maxWidth: d.width }}
        role="img"
        aria-label={label}
        focusable="false"
      >
        {d.node}
      </svg>
    </div>
  );
}
