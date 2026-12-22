// Opens a Theory page from Play's staff (src/music/guide-links.ts) the way the book
// icon does: a pushed history entry, so Back returns to the song. Before leaving, the
// song's history entry is marked with the chord the player was on; when Play mounts
// again, `consumeGuideReturn` hands that chord back so Play resumes there.

import { guidePath, returnChord, withoutReturnMark, withReturnMark, type GuideTarget } from "../music/guide-links.ts";
import { navigate } from "../router.ts";

export function openGuide(target: GuideTarget, chord?: number): void {
  try {
    window.history.replaceState(withReturnMark(window.history.state, chord), "");
  } catch {
    /* history unavailable: the guide still opens, the song just starts at the top on return */
  }
  navigate(guidePath(target));
}

// React runs mount effects twice in development; the second run must see the same answer
// as the first, so a consumed chord is kept for a moment for the same page.
const REPEAT_MS = 3000;
let last: { path: string; chord: number; at: number } | null = null;

/** The chord to resume at when this history entry was left for the guide, else null. The mark is removed. */
export function consumeGuideReturn(now: number = Date.now()): number | null {
  try {
    const path = window.location.pathname;
    const chord = returnChord(window.history.state);
    if (chord === null) {
      return last && last.path === path && now - last.at <= REPEAT_MS ? last.chord : null;
    }
    window.history.replaceState(withoutReturnMark(window.history.state), "");
    last = { path, chord, at: now };
    return chord;
  } catch {
    return null;
  }
}
