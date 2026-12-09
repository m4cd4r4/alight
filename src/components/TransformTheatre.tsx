// The honest loading "theatre" shared by Beat 3 (paste a link) and the shared-
// song cold open (/s/:videoId). Real mono timer, a deterministic bar fill capped
// below 100% that snaps to 100% only on resolve, and status lines mirroring the
// server stages. Presentational - the caller owns the clock + the analyze call.

import { useMemo } from "react";
import { clock, fillFraction, stageIndex, TRANSFORM_STAGES } from "../landing/theatre.ts";

const BAND_BARS = 24;

function TheatreBand({ fill }: { fill: number }) {
  const heights = useMemo(
    () => Array.from({ length: BAND_BARS }, (_, i) => 0.34 + 0.46 * Math.abs(Math.sin(i * 0.7 + 1))),
    [],
  );
  const barW = 6;
  const gap = 5;
  const W = BAND_BARS * barW + (BAND_BARS - 1) * gap;
  const H = 56;
  const bars = (cls: string) =>
    heights.map((h, i) => (
      <rect key={i} className={cls} x={i * (barW + gap)} y={H * (1 - h)} width={barW} height={H * h} rx={1.5} />
    ));
  return (
    <div className="fl-theatre-band">
      <svg className="fl-theatre-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        {bars("fl-theatre-bar-dim")}
      </svg>
      <svg
        className="fl-theatre-svg fl-theatre-svg-lit"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }}
      >
        {bars("fl-theatre-bar-lit")}
      </svg>
    </div>
  );
}

export function TransformTheatre({
  elapsed,
  resolving,
  label,
}: {
  /** Real elapsed ms since the analyze started. */
  elapsed: number;
  /** True once the result has landed - snaps the fill to 100% and shows "Ready". */
  resolving: boolean;
  /** Optional line under the band (e.g. "Re-analysing this shared song"). */
  label?: string;
}) {
  const fill = resolving ? 1 : fillFraction(elapsed);
  return (
    <div className="fl-theatre" role="status" aria-live="polite">
      <div className="fl-theatre-top">
        <span className="fl-theatre-clock t-mono">{clock(elapsed)}</span>
        <span key={resolving ? "ready" : stageIndex(elapsed)} className="fl-theatre-stage">
          {resolving ? "Ready" : TRANSFORM_STAGES[stageIndex(elapsed)]}
        </span>
      </div>
      <TheatreBand fill={fill} />
      {label ? <p className="fl-theatre-label">{label}</p> : null}
    </div>
  );
}
