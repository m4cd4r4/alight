// The chord-strike choreography, extracted verbatim from PlayView (V2 prep).
// This encodes the fixed edge cases that exist nowhere else as documentation:
//
//   - strike on a real chord onset (playback advancing, stepping, jumping) -
//     NOT on the initial load, NOT on a voicing/transpose re-voice of the same
//     chord (index unchanged), and NOT when a silent Start asked to skip it;
//   - pressing Play keeps you on the same chord, so the onset effect won't fire
//     for it - the first chord is struck the moment playback actually begins,
//     and the onset effect must not then double-strike it;
//   - Restart plays the first chord even when already on it (the index won't
//     change, so it is struck explicitly); Start is a silent reset.
//
// The actual sampler call is injected via `strike` (the caller gates it on
// sound-on / sampler-ready / figure-vs-chord), so this hook is pure choreography
// and unit-testable. Characterization tests: useChordStrikes.test.ts.

import { useCallback, useEffect, useRef } from "react";

export interface ChordStrikesOptions {
  /** Index of the chord that should be lit now (the view's clamped idx). */
  index: number;
  /** That chord's notes, exactly as the keyboards light them. */
  notes: string[];
  isPlaying: boolean;
  /** Sound the notes through the sampler; all audio gating lives in the caller. */
  strike: (notes: string[]) => void;
  /** Move the playhead back to the first chord (pa.restart). */
  restart: () => void;
  /**
   * Consulted on an index-change onset; return true when this onset was already
   * sounded elsewhere (the timed look-ahead scheduler) and must not re-strike.
   */
  skipStrike?: (index: number) => boolean;
}

export interface ChordStrikes {
  /** Restart button: replays the first chord, even if already on it. */
  onRestart: () => void;
  /** Start button: a silent reset - the resulting index change must not strike. */
  onStart: () => void;
}

export function useChordStrikes({ index, notes, isPlaying, strike, restart, skipStrike }: ChordStrikesOptions): ChordStrikes {
  // Strike on a real chord onset: playback advancing, stepping, or jumping to a
  // chord. NOT on the initial load (no sound before the user starts), NOT on a
  // voicing/transpose re-voice of the same chord (idx unchanged), and NOT when a
  // silent Start asked to skip it. The first chord at play-start is handled below.
  const prevIdxRef = useRef<number | null>(null);
  const suppressStrikeRef = useRef(false);
  useEffect(() => {
    if (prevIdxRef.current === index) return;
    const firstMount = prevIdxRef.current === null;
    prevIdxRef.current = index;
    if (firstMount) return;
    if (suppressStrikeRef.current) {
      suppressStrikeRef.current = false;
      return;
    }
    if (skipStrike?.(index)) return; // the look-ahead scheduler already sounded it
    strike(notes);
  }, [index, notes, strike, skipStrike]);

  // Pressing Play keeps you on the same chord, so the onset effect won't fire for
  // it - sound the current chord the moment playback actually begins.
  const prevPlayingRef = useRef(false);
  useEffect(() => {
    const justStarted = isPlaying && !prevPlayingRef.current;
    prevPlayingRef.current = isPlaying;
    if (justStarted) {
      strike(notes);
      prevIdxRef.current = index; // the onset effect must not double-strike it
    }
  }, [isPlaying, notes, index, strike]);

  // Restart plays the first chord (even if already on it); Start is a silent reset.
  const onRestart = useCallback(() => {
    const wasAtStart = index === 0;
    restart();
    if (wasAtStart) strike(notes); // idx won't change, so strike explicitly
  }, [index, restart, strike, notes]);
  const onStart = useCallback(() => {
    if (index !== 0) suppressStrikeRef.current = true; // a change is coming; keep it silent
    restart();
  }, [index, restart]);

  return { onRestart, onStart };
}
