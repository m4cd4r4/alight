// The metronome's look-ahead scheduler. A 25ms loop schedules clicks ~120ms
// ahead against the AudioContext clock, so the click stays tight even when React
// or the rAF playhead jitters. Two sources:
//   - phase-locked: real analysis beats (timeline.beats.times), mapped from
//     song-time to ctx-time each tick so seeks and speed changes stay aligned.
//   - regular: a steady tempo from bpm (manual songs, or timed songs with no
//     detected beat grid), anchored in ctx-time at play start.
// The beat-selection maths is the pure, tested helper in scheduler.ts; this hook
// is just the clock glue + the click call.

import { useEffect, useRef } from "react";
import { getGraph, hasGraph, unlock } from "./context.ts";
import { click } from "./engine.ts";
import { beatsBetween, downbeatIndices, tempoBeatsBetween } from "./scheduler.ts";

const LOOKAHEAD = 0.12; // seconds scheduled ahead each tick
const INTERVAL = 25; // scheduler poll, ms
const KICKOFF = 0.08; // first regular beat this far after start
const SEEK_RESET = 0.25; // a backward jump bigger than this re-arms the watermark

export interface MetronomeOptions {
  enabled: boolean;
  /** pa.isPlaying - clicks only while the song is actually running. */
  playing: boolean;
  timed: boolean;
  /** timeline.beats.times for phase-locking, or null. */
  beatTimes: number[] | null;
  /** Chord start times - the accent lands on the beat that begins each chord. */
  chordStarts: number[] | null;
  beatsPerBar: number;
  bpm: number;
  /** pa.getCurrentTime (song seconds) - drives the timed mapping. */
  getCurrentTime: () => number;
  speed: number;
  /**
   * Restarts the click when it changes, so it stays in phase with a step clock
   * that restarts (Broken chords switched mid-song changes the steps per chord).
   */
  restartKey?: number;
}

export function useMetronome(opts: MetronomeOptions): void {
  const { enabled, playing, timed, beatTimes, chordStarts, beatsPerBar, bpm, restartKey } = opts;
  const phaseLocked = timed && !!beatTimes && beatTimes.length > 0;

  // Live values the 25ms loop reads without re-subscribing each frame.
  const live = useRef({ getCurrentTime: opts.getCurrentTime, speed: opts.speed });
  live.current = { getCurrentTime: opts.getCurrentTime, speed: opts.speed };

  useEffect(() => {
    if (!enabled || !playing) return;
    unlock(); // the play action that flipped `playing` was a gesture
    if (!hasGraph()) return;
    const { ctx } = getGraph();

    // phase-locked: song-time watermark we have already scheduled past, and the
    // beats that begin a chord (accented so the loud click marks each change).
    let scheduledSong = live.current.getCurrentTime();
    const downbeats = downbeatIndices(beatTimes ?? [], chordStarts ?? []);
    // regular: ctx-time anchor + watermark.
    const origin = ctx.currentTime + KICKOFF;
    let scheduledCtx = ctx.currentTime;

    const tick = () => {
      const now = ctx.currentTime;
      if (phaseLocked) {
        const spd = live.current.speed || 1;
        const songNow = live.current.getCurrentTime();
        // A seek backward re-arms the watermark so beats ahead click again.
        if (songNow < scheduledSong - SEEK_RESET) scheduledSong = songNow;
        const until = songNow + LOOKAHEAD * spd;
        const ctxAtZero = now - songNow / spd; // resync the song->ctx mapping
        for (const b of beatsBetween(beatTimes!, scheduledSong, until, (i) => downbeats.has(i))) {
          const at = ctxAtZero + b.time / spd;
          if (at >= now - 0.02) click(b.accent, at);
        }
        if (until > scheduledSong) scheduledSong = until;
      } else {
        if (bpm <= 0) return;
        const spd = live.current.speed || 1;
        const period = 60 / bpm / spd;
        const until = now + LOOKAHEAD;
        for (const b of tempoBeatsBetween({ after: scheduledCtx, until, period, origin, beatsPerBar })) {
          click(b.accent, b.time);
        }
        if (until > scheduledCtx) scheduledCtx = until;
      }
    };

    tick();
    const id = window.setInterval(tick, INTERVAL);
    return () => window.clearInterval(id);
    // currentTime/speed are read live via the ref, so they are deliberately not
    // deps - re-subscribing every frame would reset the watermarks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, playing, phaseLocked, beatTimes, chordStarts, beatsPerBar, bpm, restartKey]);
}
