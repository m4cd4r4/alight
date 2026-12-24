// Sound for every key played outside Songs: the app's own piano (usePiano -> engine.keys).
// Browsers allow no audio before a gesture, so the first press unlocks the
// AudioContext and starts loading the sampler; notes pressed while it loads
// are held and played the moment it is ready (if it arrives within 2 s, so a
// slow load never plays a burst of stale notes).

import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePiano } from "../audio/usePiano.ts";
import { notePlayed } from "../components/quiet.ts";

const PENDING_MAX_MS = 2000;

declare global {
  interface Window {
    /** Dev-only: notes the hero has sent to the engine, oldest first. */
    __alightHeroNotes?: string[];
  }
}

export interface HeroSound {
  /** A key goes down. `source` is the input it came from; its release names the same one. */
  press: (note: string, source: string) => void;
  release: (note: string, source: string) => void;
  /** A note no key holds: a chord pad, a note on a staff. */
  ring: (note: string) => void;
  /** Unlock audio inside a gesture that plays nothing yet (a tap on the still). */
  warm: () => void;
}

export function useHeroSound(): HeroSound {
  const piano = usePiano();
  /** `source` null: no key holds it. `up`: its key was let go before it could sound. */
  const pending = useRef<{ note: string; source: string | null; up: boolean; at: number }[]>([]);
  const { ready, keys, prime, arm } = piano;

  const send = useCallback(
    (note: string, source: string | null) => {
      if (source === null) keys.ring(note);
      else keys.press(note, source);
      if (import.meta.env.DEV) (window.__alightHeroNotes ??= []).push(note);
    },
    [keys],
  );

  useEffect(() => {
    if (!ready || pending.current.length === 0) return;
    const now = performance.now();
    for (const p of pending.current) {
      if (now - p.at >= PENDING_MAX_MS) continue;
      // Already let go: a short ring, as nothing will release it now.
      send(p.note, p.up ? null : p.source);
    }
    pending.current = [];
  }, [ready, send]);

  const warm = useCallback(() => {
    if (ready) return;
    arm(); // resume the AudioContext inside the gesture (iOS needs this)
    prime();
  }, [ready, arm, prime]);

  const strike = useCallback(
    (note: string, source: string | null) => {
      if (ready) {
        send(note, source);
        return;
      }
      warm();
      pending.current.push({ note, source, up: false, at: performance.now() });
    },
    [ready, send, warm],
  );
  const release = useCallback(
    (note: string, source: string) => {
      for (const p of pending.current) if (p.note === note && p.source === source) p.up = true;
      keys.release(note, source);
    },
    [keys],
  );
  const ring = useCallback((note: string) => strike(note, null), [strike]);
  const press = useCallback(
    (note: string, source: string) => {
      notePlayed();
      strike(note, source);
    },
    [strike],
  );

  return useMemo(() => ({ press, release, ring, warm }), [press, release, ring, warm]);
}
