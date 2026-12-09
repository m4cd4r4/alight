// Transport pill - play/pause + time readout + song name, top-left, always
// visible (DESIGN-LANGUAGE.md #7).
//
// Wave 1a changed usePlayAlong: the playhead is no longer a re-rendering
// `currentTime` value but a `getCurrentTime()` poll (the tree only re-renders on
// an index change, not at 60fps). So the smooth clock is read by its OWN small
// child that rAF-polls and commits state only when the displayed second flips -
// exactly the pattern the hook's own doc-comment prescribes. This keeps the
// primitive's parent free of per-frame renders.

import { useEffect, useRef, useState } from "react";
import { PlayIcon, PauseIcon } from "./icons.tsx";
import { formatClock } from "./time.ts";

interface TransportPillProps {
  isPlaying: boolean;
  onToggle: () => void;
  songName: string;
  /**
   * Poll for the smooth playhead (timed mode). Omit in manual mode - the readout
   * then sits at the static `time` (or hides). A function, not a value, to match
   * usePlayAlong.getCurrentTime.
   */
  getCurrentTime?: () => number;
  /** Static fallback time (manual mode has no smooth clock). */
  time?: number;
  /** Play is a no-op until a tempo is tapped (manual mode). */
  canPlay?: boolean;
}

function Clock({ getTime, active }: { getTime: () => number; active: boolean }) {
  const [text, setText] = useState(() => formatClock(getTime()));
  const raf = useRef(0);
  useEffect(() => {
    // Sync once so a seek-while-paused still shows (covers the !active case).
    let last = formatClock(getTime());
    setText(last);
    // Only chase frames while playing; a paused clock does not tick.
    if (!active) return;
    const tick = () => {
      // Poll every frame but commit only when the shown value changes, so the
      // readout ticks once a second instead of re-rendering 60x.
      const now = formatClock(getTime());
      if (now !== last) {
        last = now;
        setText(now);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [getTime, active]);
  return <span className="v2-transport-time">{text}</span>;
}

export function TransportPill({
  isPlaying,
  onToggle,
  songName,
  getCurrentTime,
  time = 0,
  canPlay = true,
}: TransportPillProps) {
  return (
    <div className="v2-transport">
      <button
        type="button"
        className="v2-transport-play"
        aria-label={isPlaying ? "Pause" : "Play"}
        disabled={!canPlay}
        onClick={onToggle}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      {getCurrentTime ? (
        <Clock getTime={getCurrentTime} active={isPlaying} />
      ) : (
        <span className="v2-transport-time">{formatClock(time)}</span>
      )}
      <span className="v2-transport-name" title={songName}>
        {songName}
      </span>
    </div>
  );
}
