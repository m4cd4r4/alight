// rhythm.in-play.pic: Play's staff for C and F, shown twice with an arrow
// between. The ring is on the first bar, then on the second. Under 640px the
// two frames stack. Each frame lays its two bars out as a phone does (`fit`), so
// the bars fill the frame at any width and nothing scrolls.

import { useRef } from "react";
import { useNarrow } from "../kit/useNarrow.ts";
import { StaticBarStaff } from "./StaticBarStaff.tsx";

const CHORDS = ["C", "F"] as const;

export function RhythmFrames({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  return (
    <div className="th-frames" ref={wrap} role="img" aria-label={alt} data-narrow={narrow || undefined}>
      <div className="th-frame">
        <StaticBarStaff chords={CHORDS} activeStep={0} fit />
      </div>
      <svg className="th-frames-arrow" viewBox="0 0 40 24" width="40" height="24" aria-hidden="true" focusable="false">
        <line className="th-guide" x1="4" y1="12" x2="30" y2="12" />
        <polygon className="th-head" points="36,12 28,16 28,8" />
      </svg>
      <div className="th-frame">
        <StaticBarStaff chords={CHORDS} activeStep={1} fit />
      </div>
    </div>
  );
}
