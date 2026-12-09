// Look-ahead scheduling for chord onsets during timed playback (V1 review 3.1:
// onsets used to fire from a render-driven effect, inheriting rAF + React-commit
// jitter of 16-50ms while the metronome was properly look-ahead scheduled - with
// the metronome on, click and chord audibly drifted apart under jank).
//
// Same shape as useMetronome: a 25ms poll finds onsets up to 120ms ahead of the
// playhead. The engine is keep-verbatim this wave and playChord() takes no
// absolute ctx-time, so the final stretch is bridged by an armed timer that
// fires ENGINE_LEAD_MS before the onset (playChord schedules its attack that
// far after the call). Timer jitter is ~1-4ms in a foreground tab - and the
// whole clock is rAF-driven, so background throttling pauses playback anyway.
//
// Strikes for stepping, jumping, play-start, and manual/figure songs stay
// render-driven in useChordStrikes; this hook only covers playback ADVANCING
// across an onset. Each strike it makes is recorded so useChordStrikes can skip
// the (later) index-change strike for the same onset via `wasScheduled`.

import { useEffect, useRef } from "react";
import type { TimedChord } from "../music/timeline.ts";

const LOOKAHEAD = 0.12; // seconds of song-time scheduled ahead each poll (at 1x)
const INTERVAL = 25; // scheduler poll, ms
const SEEK_RESET = 0.25; // a backward jump bigger than this re-arms the watermark
const ENGINE_LEAD_MS = 20; // playChord() schedules its attack this far after the call
const STRUCK_TTL_MS = 300; // how long a scheduled strike suppresses the onset effect

export interface ChordSchedulerOptions {
  /** Sound is on (the injected strike also gates, but off = do not arm timers). */
  enabled: boolean;
  /** pa.isPlaying. */
  playing: boolean;
  /** Timed onsets to schedule against; null for manual/figure songs (hook off). */
  chords: TimedChord[] | null;
  /** pa.getCurrentTime - the smooth song clock. */
  getCurrentTime: () => number;
  speed: number;
  /**
   * When an A-B loop is set, the song-time of the loop's end; Infinity
   * otherwise. Onsets at or past it are unreachable (the clock wraps first),
   * so scheduling them would strike the wrong chord at every wrap.
   */
  loopEndTime: number;
  /** Voiced notes for chord i, read at fire time (voicing/transpose live). */
  notesFor: (index: number) => string[];
  /** The gated sampler call (PlayView's strikeNotes). */
  strike: (notes: string[]) => void;
}

export interface ChordScheduler {
  /**
   * True (and consumed) when this hook already sounded chord `index` within the
   * last STRUCK_TTL_MS - useChordStrikes passes this as `skipStrike` so the
   * index-change effect does not double-strike a scheduled onset.
   */
  wasScheduled: (index: number) => boolean;
}

export function useChordScheduler(opts: ChordSchedulerOptions): ChordScheduler {
  const { enabled, playing, chords } = opts;

  // Live values the 25ms loop and fire-time callbacks read without re-subscribing.
  const live = useRef(opts);
  live.current = opts;

  // Onset indices this hook struck, by strike time (performance.now). The TTL
  // is a heuristic with two accepted edges: >300ms of main-thread jank between
  // strike and index commit re-strikes the chord, and pausing within 300ms of a
  // scheduled strike then stepping onto that chord suppresses one manual
  // strike. Both windows are narrow and self-heal on the next onset.
  const struckRef = useRef(new Map<number, number>());
  const wasScheduledRef = useRef((index: number): boolean => {
    const at = struckRef.current.get(index);
    if (at === undefined) return false;
    struckRef.current.delete(index);
    return performance.now() - at <= STRUCK_TTL_MS;
  });

  useEffect(() => {
    if (!enabled || !playing || !chords || chords.length === 0) return;
    // Song-time we have already scheduled past. Onsets at or before the current
    // position are NOT scheduled - the play-start strike handles the chord we
    // are already inside (useChordStrikes' justStarted path).
    let scheduledSong = live.current.getCurrentTime();
    const pending = new Set<ReturnType<typeof setTimeout>>();

    const tick = () => {
      const spd = live.current.speed || 1;
      const songNow = live.current.getCurrentTime();
      // A seek backward (A-B loop wrap, Restart while playing) re-arms the
      // watermark so onsets ahead of the new position fire again. A seek
      // FORWARD must not fire the skipped chords: the lower bound below is
      // never behind the playhead, so only onsets genuinely ahead are armed -
      // the seek's own index-change strike owns the destination chord.
      if (songNow < scheduledSong - SEEK_RESET) scheduledSong = songNow;
      const after = Math.max(scheduledSong, songNow);
      const until = songNow + LOOKAHEAD * spd;
      // The clock wraps at the loop end, so onsets at/past it are unreachable
      // (the chord after an A-B range starts exactly AT the loop end - strict <).
      const reachable = live.current.loopEndTime;
      for (let i = 0; i < chords.length; i++) {
        const onset = chords[i].start;
        if (onset > after && onset <= until && onset < reachable) {
          const delayMs = Math.max(0, ((onset - songNow) / spd) * 1000 - ENGINE_LEAD_MS);
          const index = i;
          const id = setTimeout(() => {
            pending.delete(id);
            struckRef.current.set(index, performance.now());
            live.current.strike(live.current.notesFor(index));
          }, delayMs);
          pending.add(id);
        }
      }
      if (until > scheduledSong) scheduledSong = until;
    };

    tick();
    const id = setInterval(tick, INTERVAL);
    return () => {
      clearInterval(id);
      for (const t of pending) clearTimeout(t);
    };
  }, [enabled, playing, chords]);

  return { wasScheduled: wasScheduledRef.current };
}
