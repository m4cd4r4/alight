// Sound for the Home hero: the app's own piano (usePiano -> engine.playNote).
// Browsers allow no audio before a gesture, so the first press unlocks the
// AudioContext and starts loading the sampler; notes pressed while it loads
// are held and played the moment it is ready (if it arrives within 2 s, so a
// slow load never plays a burst of stale notes).

import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePiano } from "../audio/usePiano.ts";

const PENDING_MAX_MS = 2000;

declare global {
  interface Window {
    /** Dev-only: notes the hero has sent to the engine, oldest first. */
    __alightHeroNotes?: string[];
  }
}

export interface HeroSound {
  play: (note: string) => void;
  /** Unlock audio inside a gesture that plays nothing yet (a tap on the still). */
  warm: () => void;
}

export function useHeroSound(): HeroSound {
  const piano = usePiano();
  const pending = useRef<{ note: string; at: number }[]>([]);
  const { ready, playNote, prime, arm } = piano;

  const send = useCallback(
    (note: string) => {
      playNote(note);
      if (import.meta.env.DEV) (window.__alightHeroNotes ??= []).push(note);
    },
    [playNote],
  );

  useEffect(() => {
    if (!ready || pending.current.length === 0) return;
    const now = performance.now();
    for (const p of pending.current) if (now - p.at < PENDING_MAX_MS) send(p.note);
    pending.current = [];
  }, [ready, send]);

  const warm = useCallback(() => {
    if (ready) return;
    arm(); // resume the AudioContext inside the gesture (iOS needs this)
    prime();
  }, [ready, arm, prime]);

  const play = useCallback(
    (note: string) => {
      if (ready) {
        send(note);
        return;
      }
      warm();
      pending.current.push({ note, at: performance.now() });
    },
    [ready, send, warm],
  );

  return useMemo(() => ({ play, warm }), [play, warm]);
}
