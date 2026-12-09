// Step grid - the drawable sequencer grid (DESIGN-LANGUAGE.md #5). Empty cells
// are inset; filled cells carry the accent. Paint by dragging: the cell you
// press flips, and the drag paints every cell it crosses to that same state.
// Bar-group gaps every 4 columns. Cell maths in step-grid-model.ts.
//
// Pointer handling captures on the CONTAINER (not each cell) and hit-tests with
// elementFromPoint, so a touch drag keeps painting across cells - per-cell
// capture would pin events to the first cell and stop the paint dead.

import { useRef } from "react";
import { isBarBoundary, paint, toggle, type Cells } from "./step-grid-model.ts";

interface StepGridProps {
  /** One boolean per step, row-major over `rows` x `cols`. */
  cells: Cells;
  rows: number;
  cols: number;
  onChange: (cells: boolean[]) => void;
  /** Columns per bar group (visual gap before each). Default 4. */
  groupSize?: number;
  label?: string;
}

function cellIndexAt(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>(".v2-cell");
  if (!el?.dataset.index) return null;
  return Number(el.dataset.index);
}

export function StepGrid({
  cells,
  rows,
  cols,
  onChange,
  groupSize = 4,
  label = "Sequencer grid",
}: StepGridProps) {
  // The paint target for the current drag, and the cells already touched this
  // drag (so re-entering a cell doesn't re-toggle it). `cells` is read fresh via
  // a ref because pointermove fires faster than props settle.
  const painting = useRef<boolean | null>(null);
  const touched = useRef<Set<number>>(new Set());
  const live = useRef<Cells>(cells);
  live.current = cells;

  const applyTo = (i: number) => {
    if (i < 0 || i >= rows * cols || touched.current.has(i)) return;
    touched.current.add(i);
    const next = paint(live.current, i, painting.current!);
    live.current = next;
    onChange(next);
  };

  const start = (i: number) => {
    const { cells: next, target } = toggle(live.current, i);
    painting.current = target;
    touched.current = new Set([i]);
    live.current = next;
    onChange(next);
  };
  const stop = () => {
    painting.current = null;
    touched.current.clear();
  };

  return (
    <div
      className="v2-grid"
      role="group"
      aria-label={label}
      style={{ "--v2-grid-cols": cols } as React.CSSProperties}
      onPointerDown={(e) => {
        const i = cellIndexAt(e.clientX, e.clientY);
        if (i === null) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        start(i);
      }}
      onPointerMove={(e) => {
        if (painting.current === null) return;
        const i = cellIndexAt(e.clientX, e.clientY);
        if (i !== null) applyTo(i);
      }}
      onPointerUp={(e) => {
        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
        stop();
      }}
      onPointerCancel={stop}
    >
      {Array.from({ length: rows * cols }, (_, i) => {
        const col = i % cols;
        const on = cells[i] ?? false;
        return (
          <button
            key={i}
            type="button"
            data-index={i}
            className="v2-cell"
            data-on={on || undefined}
            data-bar={isBarBoundary(col, groupSize) || undefined}
            aria-label={`Step ${col + 1}, row ${Math.floor(i / cols) + 1}`}
            aria-pressed={on}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onChange(toggle(cells, i).cells);
              }
            }}
          />
        );
      })}
    </div>
  );
}
