// The playhead. Drives the play-along clock for the Play view and reconciles
// the two timing modes behind one interface:
//
//   timed  - a real analysis Timeline (beat-accurate chords + lyrics). A
//            requestAnimationFrame clock advances the playhead in a ref; the
//            active chord/lyric indices are derived from it by the pure
//            selectors and only an index CHANGE commits state (no 60fps
//            re-render). Read the smooth time via getCurrentTime().
//   manual - no timing (paste / UG-only). Stepping is index-based, exactly as
//            before; "play" auto-advances one chord per bar at the tapped tempo,
//            and is simply unavailable until a tempo is tapped.
//
// Either way the Play view reads `activeIndex` and renders the same keyboards.
// Practice aids ride on top of both modes: a playback `speed` multiplier, a
// count-in before play starts, and an A-B `loop` over a chord range. Pure
// timing maths lives in music/timeline.ts; this is only the React glue.

import { useCallback, useEffect, useRef, useState } from "react";
import { chordIndexAt, lyricIndexAt, type Timeline } from "../music/timeline.ts";

const DEFAULT_BEATS_PER_BAR = 4; // manual auto-advance gives each chord one bar
const TAP_WINDOW_MS = 2000; // taps older than this start a fresh tempo estimate
const MIN_BPM = 30;
const MAX_BPM = 300;
// Longest step one timed frame may take. A slow device still keeps real time
// down to 4 frames a second; anything longer is a page that was not running.
const MAX_FRAME_STEP_S = 0.25;
const COUNT_IN_FALLBACK_BPM = 100; // when no tempo is known yet
// Manual songs carry no detected tempo. Seed a gentle default so Play
// auto-advances out of the box (one chord per bar); Tap tempo still refines it.
const DEFAULT_MANUAL_BPM = 90;
// Note-sequence (figure) songs pace each step by its own beat length; seed a
// gentle tempo so the arpeggio rolls without a tap. Per-song `bpm` overrides it.
const DEFAULT_FIGURE_BPM = 60;

export interface LoopRange {
  /** Inclusive chord indices; start <= end. */
  start: number;
  end: number;
}

export interface PlayAlong {
  /** True when a real analysis timeline drives a clock; false for manual mode. */
  timed: boolean;
  isPlaying: boolean;
  /**
   * Seconds from song start (timed mode); 0 in manual mode. A function, not
   * state: the clock advances in a ref so the tree only re-renders when a
   * derived index changes, not at 60fps. Smooth-progress display (the lands-in
   * bar) polls this from its own small component instead.
   */
  getCurrentTime: () => number;
  /** Index into the voiced step sequence that should be lit now (a chord, or one note of a broken chord). */
  activeIndex: number;
  /** Index of the lyric line to highlight (timed mode); -1 before the first / none. */
  lyricIndex: number;
  /** Tempo in BPM; 0 when unknown. */
  bpm: number;
  /** True once playback has run to the last chord (the "you played it through" moment). */
  ended: boolean;
  /** Dismiss the completion state without moving the playhead. */
  dismissEnd: () => void;
  /** Whether play/pause does anything (always in timed mode; needs a tempo in manual). */
  canPlay: boolean;
  /** Playback speed multiplier (1 = normal, 0.75, 0.5 for practice). */
  speed: number;
  setSpeed: (speed: number) => void;
  /** A-B practice loop over a chord range (chord units, even when each chord is several steps), or null. */
  loop: LoopRange | null;
  setLoopStart: () => void;
  setLoopEnd: () => void;
  clearLoop: () => void;
  /** Whether a count-in precedes play. */
  countInEnabled: boolean;
  setCountInEnabled: (on: boolean) => void;
  /** True during the pre-roll count; `countdown` is the beat number shown. */
  countingIn: boolean;
  countdown: number;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  /** Jump straight to a chord by index (both modes). */
  goTo: (index: number) => void;
  restart: () => void;
  /** Register a tap for tap-tempo; updates bpm once two taps are in. */
  tap: () => void;
}

/** A note-sequence song's per-step beat lengths and suggested tempo. */
export interface FigureClock {
  stepBeats: number[];
  bpm?: number;
}

export function usePlayAlong(
  timeline: Timeline | null,
  count: number,
  figure?: FigureClock | null,
  /** Beats in a bar: manual auto-advance holds each chord one bar, and the count-in counts one bar. */
  beatsPerBar: number = DEFAULT_BEATS_PER_BAR,
  /**
   * Steps each chord is split into (manual mode only). With broken chords on, `count`
   * is chords x this, a chord still lasts one bar and each step an equal share of it,
   * so the song keeps its length and tempo. The loop and the playhead survive a change
   * of this value: the loop is kept in chord units, the playhead moves to the first
   * step of the chord it was in.
   */
  stepsPerChord: number = 1,
): PlayAlong {
  const barBeats = beatsPerBar > 0 ? beatsPerBar : DEFAULT_BEATS_PER_BAR;
  const timed = !!timeline && timeline.chords.length > 0 && timeline.duration > 0;
  // Figure mode: a manual song whose steps carry their own rhythm (arpeggio /
  // melody). The clock advances per step by `stepBeats[i]`, not one per bar.
  const figureBeats = !timed && figure && figure.stepBeats.length ? figure.stepBeats : null;
  const figureBpm = figure?.bpm;
  const sub = timed || figureBeats ? 1 : Math.max(1, Math.floor(stepsPerChord) || 1);

  const [isPlaying, setIsPlaying] = useState(false);
  const [timedIdx, setTimedIdx] = useState(0);
  const [lyricIndex, setLyricIndex] = useState(() =>
    timeline ? lyricIndexAt(timeline.lyrics, 0) : -1,
  );
  const [manualIdx, setManualIdx] = useState(0);
  // The playhead is a step index; when the steps per chord change, keep the place by
  // moving to the first step of the chord it was in. Adjusted during render so no
  // frame shows the old index against the new step count.
  const [prevSub, setPrevSub] = useState(sub);
  if (prevSub !== sub) {
    setPrevSub(sub);
    setManualIdx((i) => Math.floor(i / prevSub) * sub);
  }
  const seedBpm = () =>
    Math.round(
      timeline?.beats?.bpm ??
        (figureBeats ? figureBpm ?? DEFAULT_FIGURE_BPM : timed ? 0 : DEFAULT_MANUAL_BPM),
    );
  const [bpm, setBpm] = useState(seedBpm);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState<LoopRange | null>(null);
  const [countInEnabled, setCountInEnabled] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [ended, setEnded] = useState(false);

  // A fresh song resets the playhead and any range that pointed into the old one,
  // and reseeds the tempo from its source (figure tempo / detected BPM / default).
  useEffect(() => {
    setIsPlaying(false);
    timeRef.current = 0;
    setTimedIdx(0);
    setLyricIndex(timeline ? lyricIndexAt(timeline.lyrics, 0) : -1);
    setManualIdx(0);
    setBpm(seedBpm());
    setLoop(null);
    setCountingIn(false);
    setCountdown(0);
    setEnded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline, figureBeats, figureBpm]);

  // Clamped: a song swap can render once before the reset effect runs, and the
  // old index must not point past the new song's chords.
  const activeIndex = timed ? Math.min(timedIdx, Math.max(count - 1, 0)) : manualIdx;

  // The playhead in seconds. A ref, not state: the clock writes it every frame,
  // and only flips the derived chord/lyric indices into state when they change,
  // so timed playback no longer re-renders the whole Play view at 60fps.
  const timeRef = useRef(0);
  const getCurrentTime = useCallback(() => timeRef.current, []);

  // Latest values the clock closures read without re-subscribing each frame.
  const speedRef = useRef(speed);
  const loopRef = useRef<LoopRange | null>(loop);
  const activeIndexRef = useRef(activeIndex);
  const lyricIndexRef = useRef(lyricIndex);
  const bpmRef = useRef(bpm);
  const subRef = useRef(sub);
  speedRef.current = speed;
  // The clocks work in steps; the loop is stored in chord units.
  loopRef.current = loop ? { start: loop.start * sub, end: loop.end * sub + sub - 1 } : null;
  subRef.current = sub;
  activeIndexRef.current = activeIndex;
  lyricIndexRef.current = lyricIndex;
  bpmRef.current = bpm;

  // One place to move the playhead: write the ref, then re-derive the indices
  // immediately so a seek is visible even while paused.
  const seek = useCallback(
    (seconds: number) => {
      timeRef.current = seconds;
      if (timeline) {
        setTimedIdx(Math.max(0, chordIndexAt(timeline.chords, seconds)));
        setLyricIndex(lyricIndexAt(timeline.lyrics, seconds));
      }
      setEnded(false);
    },
    [timeline],
  );

  // Timed clock: advance the time ref by real elapsed time (scaled by speed)
  // each frame, wrapping at the loop end and stopping at the song's end. Only
  // an index change touches React state (V1 review risk 2: the old clock
  // committed state per rAF frame and re-rendered the whole view at 60fps).
  useEffect(() => {
    if (!timed || !isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // rAF stops while the page is hidden or the screen sleeps, so the first
      // frame back carries the whole gap. Cap the step so the song picks up
      // where the player left it instead of skipping ahead by the time away.
      const dt = Math.min((now - last) / 1000, MAX_FRAME_STEP_S);
      last = now;
      const t = timeRef.current;
      let nt = t + dt * speedRef.current;
      const lp = loopRef.current;
      if (lp) {
        // Soft loop: wrap only when playback advances across the loop end, so a
        // tap/seek out of the range releases the loop instead of snapping back.
        const loopEnd = timeline!.chords[lp.end]?.end ?? timeline!.duration;
        if (t < loopEnd && nt >= loopEnd) nt = timeline!.chords[lp.start]?.start ?? 0;
      }
      const done = nt >= timeline!.duration;
      if (done) nt = timeline!.duration;
      timeRef.current = nt;
      const idx = Math.max(0, chordIndexAt(timeline!.chords, nt));
      if (idx !== activeIndexRef.current) setTimedIdx(idx);
      const li = lyricIndexAt(timeline!.lyrics, nt);
      if (li !== lyricIndexRef.current) setLyricIndex(li);
      if (done) {
        setIsPlaying(false);
        setEnded(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timed, isPlaying, timeline]);

  // Manual auto-advance: one chord per bar at the tapped tempo, scaled by speed,
  // wrapping inside the loop range when one is set. Figure songs use the
  // per-step clock below instead.
  useEffect(() => {
    if (timed || figureBeats || !isPlaying || bpm <= 0 || count === 0) return;
    const stepMs = ((60_000 / bpm) * barBeats) / speed / sub;
    const id = setInterval(() => {
      setManualIdx((i) => {
        const lp = loopRef.current;
        const nextIdx = i + 1;
        // Soft loop: only cycle while the playhead is inside the range; stepping
        // out (via goTo) lets playback continue past it until it re-enters.
        if (lp && i >= lp.start && i <= lp.end) return nextIdx > lp.end ? lp.start : nextIdx;
        // No loop: stop on the last chord and mark the song complete.
        if (nextIdx >= count) {
          setIsPlaying(false);
          setEnded(true);
          return count - 1;
        }
        return nextIdx;
      });
    }, stepMs);
    return () => clearInterval(id);
  }, [timed, figureBeats, isPlaying, bpm, count, speed, barBeats, sub]);

  // Figure auto-advance: dwell on each step for its own beat length, then move
  // on. Re-runs per step (manualIdx in deps), so a tap/seek mid-play simply
  // reschedules from the new step. Honours the same soft A-B loop.
  useEffect(() => {
    if (!figureBeats || !isPlaying || bpm <= 0 || count === 0) return;
    const beats = figureBeats[manualIdx] ?? 1;
    const dwellMs = (beats * (60_000 / bpm)) / speed;
    const id = setTimeout(() => {
      setManualIdx((i) => {
        const lp = loopRef.current;
        const nextIdx = i + 1;
        if (lp && i >= lp.start && i <= lp.end) return nextIdx > lp.end ? lp.start : nextIdx;
        if (nextIdx >= count) {
          setIsPlaying(false);
          setEnded(true);
          return count - 1;
        }
        return nextIdx;
      });
    }, dwellMs);
    return () => clearTimeout(id);
  }, [figureBeats, isPlaying, bpm, count, speed, manualIdx]);

  // Count-in: tick down the beats, then hand off to the real clock.
  useEffect(() => {
    if (!countingIn) return;
    // Capture the tempo once so tapping a new tempo mid-count does not restart it.
    const effBpm = bpmRef.current > 0 ? bpmRef.current : COUNT_IN_FALLBACK_BPM;
    const beatMs = 60_000 / effBpm;
    let beat = barBeats;
    const id = setInterval(() => {
      beat -= 1;
      if (beat <= 0) {
        clearInterval(id);
        setCountdown(0);
        setCountingIn(false);
        setIsPlaying(true);
      } else {
        setCountdown(beat);
      }
    }, beatMs);
    return () => clearInterval(id);
  }, [countingIn, barBeats]);

  const next = useCallback(() => {
    setEnded(false);
    if (timed) {
      const i = chordIndexAt(timeline!.chords, timeRef.current);
      const target = timeline!.chords[Math.min(i + 1, timeline!.chords.length - 1)];
      if (target) seek(target.start);
    } else if (count > 0) {
      setManualIdx((i) => (i + 1) % count);
    }
  }, [timed, timeline, count, seek]);

  const prev = useCallback(() => {
    setEnded(false);
    if (timed) {
      const i = chordIndexAt(timeline!.chords, timeRef.current);
      const target = timeline!.chords[Math.max(i - 1, 0)];
      if (target) seek(target.start);
    } else if (count > 0) {
      setManualIdx((i) => (i - 1 + count) % count);
    }
  }, [timed, timeline, count, seek]);

  const goTo = useCallback(
    (index: number) => {
      if (count === 0) return;
      setEnded(false);
      if (timed) {
        const clamped = Math.min(Math.max(index, 0), timeline!.chords.length - 1);
        const target = timeline!.chords[clamped];
        if (target) seek(target.start);
      } else {
        setManualIdx(((index % count) + count) % count);
      }
    },
    [timed, timeline, count, seek],
  );

  const restart = useCallback(() => {
    setEnded(false);
    if (timed) seek(0);
    else setManualIdx(0);
  }, [timed, seek]);

  const setLoopStart = useCallback(() => {
    const s = Math.floor(activeIndexRef.current / subRef.current);
    setLoop((prev) => ({ start: s, end: prev && prev.end >= s ? prev.end : s }));
  }, []);
  const setLoopEnd = useCallback(() => {
    const e = Math.floor(activeIndexRef.current / subRef.current);
    setLoop((prev) => ({ start: prev && prev.start <= e ? prev.start : e, end: e }));
  }, []);
  const clearLoop = useCallback(() => setLoop(null), []);
  const dismissEnd = useCallback(() => setEnded(false), []);

  const canPlay = timed || bpm > 0;
  const togglePlay = useCallback(() => {
    if (!canPlay) return;
    if (isPlaying || countingIn) {
      setIsPlaying(false);
      setCountingIn(false);
      return;
    }
    // Pressing Play after the song finished replays it from the top.
    if (ended) {
      if (timed) seek(0);
      else setManualIdx(0);
      setEnded(false);
    }
    if (countInEnabled) {
      setCountdown(barBeats);
      setCountingIn(true);
    } else {
      setIsPlaying(true);
    }
  }, [canPlay, isPlaying, countingIn, countInEnabled, ended, timed, seek, barBeats]);

  const tapsRef = useRef<number[]>([]);
  const tap = useCallback(() => {
    const now = performance.now();
    const recent = tapsRef.current.filter((t) => now - t < TAP_WINDOW_MS);
    recent.push(now);
    tapsRef.current = recent.slice(-5);
    if (tapsRef.current.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapsRef.current.length; i++) sum += tapsRef.current[i] - tapsRef.current[i - 1];
      const avg = sum / (tapsRef.current.length - 1);
      setBpm(Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(60_000 / avg))));
    }
  }, []);

  return {
    timed,
    isPlaying,
    getCurrentTime,
    activeIndex,
    lyricIndex,
    bpm,
    ended,
    dismissEnd,
    canPlay,
    speed,
    setSpeed,
    loop,
    setLoopStart,
    setLoopEnd,
    clearLoop,
    countInEnabled,
    setCountInEnabled,
    countingIn,
    countdown,
    togglePlay,
    next,
    prev,
    goTo,
    restart,
    tap,
  };
}
