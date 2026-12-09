// staff.steps.pic: a step and a skip on the upper staff, each over its two keys.
// Two groups side by side; under 640px they stack. One measurement of the
// column drives both, so they always agree on the line gap.

import { useRef, type ReactNode } from "react";
import { Keys, type KeysGeometry } from "../kit/Keys.tsx";
import { letterOf, midiOf, rangeOf, type KeyState } from "../kit/keys-model.ts";
import { arcArrow, word } from "../kit/marks.tsx";
import { drawStaff } from "../kit/staff-draw.tsx";
import { gapFor, noteG } from "../kit/staff-model.ts";
import { useNarrow } from "../kit/useNarrow.ts";

const RANGE = rangeOf("E4", "G4");
const PAD = 30;

interface Group {
  from: string;
  to: string;
  word: string;
}

const GROUPS: readonly Group[] = [
  { from: "E4", to: "F4", word: "step" },
  { from: "E4", to: "G4", word: "skip" },
];

function group(grp: Group, narrow: boolean): ReactNode {
  const a = midiOf(grp.from);
  const b = midiOf(grp.to);
  return (
    <Keys
      key={grp.word}
      label={grp.word}
      range={RANGE}
      narrow={narrow}
      padX={PAD}
      top={(n) => 8 * gapFor(n)}
      states={{ [a]: "mark", [b]: "mark" } as Record<number, KeyState>}
      names={{ [a]: letterOf(a), [b]: letterOf(b) }}
      overlay={(geo: KeysGeometry) => {
        const g = gapFor(geo.narrow);
        const off = -geo.top + 2 * g;
        const xa = geo.keyOf(a)?.cx ?? 0;
        const xb = geo.keyOf(b)?.cx ?? 0;
        const high = Math.min(noteG(grp.from, "treble"), noteG(grp.to, "treble"));
        const arcY = off + (high - 0.9) * g;
        return (
          <>
            <g transform={`translate(0 ${off})`}>
              {drawStaff({
                g,
                x0: -PAD,
                x1: geo.width + PAD,
                notes: [
                  { key: "a", note: grp.from, clef: "treble", x: xa, hand: "right" },
                  { key: "b", note: grp.to, clef: "treble", x: xb, hand: "right" },
                ],
              })}
            </g>
            {arcArrow("arc", xa, xb, arcY, 12)}
            {word("w", (xa + xb) / 2, off - 0.8 * g, grp.word, { bounds: geo.bounds })}
          </>
        );
      }}
    />
  );
}

export function StaffSteps({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  return (
    <div className="th-pair" ref={wrap} role="img" aria-label={alt} data-narrow={narrow || undefined}>
      {GROUPS.map((grp) => group(grp, narrow))}
    </div>
  );
}
