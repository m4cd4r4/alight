// rhythm.beat.pic, playable as rhythm.beat.play. Eight beats in two bars of four.
// A round button (Play's play and pause icons, 56px) starts a steady beat at 100
// a minute: each beat the next dot ticks and the app's metronome click sounds.
// The row loops and stops by itself after 32 beats.

import { useCallback, useEffect, useRef, useState } from "react";
import { unlock } from "../../audio/context.ts";
import { click } from "../../audio/engine.ts";
import { PauseIcon, PlayIcon } from "../../v2/icons.tsx";
import { drawBeats } from "../kit/beats-draw.tsx";
import { Canvas } from "../kit/Canvas.tsx";
import { takeTurn } from "./turns.ts";

const BPM = 100;
const BEAT_MS = 60000 / BPM;
const TICK_MS = 150;
const TOTAL = 32;
const BEATS = 8;

export function RhythmBeat({ alt }: { alt: string }) {
  const [running, setRunning] = useState(false);
  const [tick, setTick] = useState<number | null>(null);
  const timers = useRef<{ every?: number; off?: number }>({});

  const stop = useCallback(() => {
    window.clearInterval(timers.current.every);
    window.clearTimeout(timers.current.off);
    timers.current = {};
    setRunning(false);
    setTick(null);
  }, []);

  useEffect(() => stop, [stop]);

  const start = () => {
    takeTurn(stop);
    unlock();
    let n = 0;
    const beat = () => {
      setTick(n % BEATS);
      click(n % 4 === 0);
      window.clearTimeout(timers.current.off);
      timers.current.off = window.setTimeout(() => setTick(null), TICK_MS);
      n += 1;
      if (n >= TOTAL) {
        // Let the last tick show, then stop.
        window.clearInterval(timers.current.every);
        timers.current.every = undefined;
        window.setTimeout(stop, BEAT_MS);
      }
    };
    setRunning(true);
    beat();
    timers.current.every = window.setInterval(beat, BEAT_MS);
  };

  return (
    <div className="th-beatplay">
      <button
        type="button"
        className="th-roundbtn"
        aria-label={running ? "Stop the beat" : "Start the beat"}
        onClick={running ? stop : start}
      >
        {running ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
      </button>
      <Canvas
        label={alt}
        build={() => {
          const row = drawBeats({ beats: BEATS, ticking: tick });
          return { node: row.node, width: row.width, height: row.height };
        }}
      />
    </div>
  );
}
