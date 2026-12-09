// The fading light in a unit's reward song, and the unlit replay after it.
//
// In the song a note's light dims once the child has played that note right
// FADE_AFTER times. A miss, or a pause of HINT_AFTER_MS, brings the light back
// for that note, and it then needs FADE_AFTER more right plays to dim again.
// In the unlit replay no key is lit; only a pause brings a note's light back,
// and a miss on its own does not.

import type { Light } from "../music/types.ts";

export const FADE_AFTER = 2;
export const HINT_AFTER_MS = 3000;

/** How a song pass shows its lights: fading as notes are learned, or none at all. */
export type SongPass = "fade" | "unlit";

/** Right plays per note name since its light last came back. */
export type FadeCounts = Readonly<Record<string, number>>;

export const NO_COUNTS: FadeCounts = {};

export const isFaded = (counts: FadeCounts, note: string): boolean => (counts[note] ?? 0) >= FADE_AFTER;

/** The note was played right: one more towards its light dimming. */
export const playedRight = (counts: FadeCounts, note: string): FadeCounts => ({ ...counts, [note]: (counts[note] ?? 0) + 1 });

/** The note's light came back (a miss or a pause): its count starts again. */
export const lightBack = (counts: FadeCounts, note: string): FadeCounts => ({ ...counts, [note]: 0 });

/** What the target key shows. `hint` is true once its light has been called back for this note. */
export function targetLight(pass: SongPass, counts: FadeCounts, note: string, hint: boolean): Light {
  if (hint) return "lit";
  if (pass === "unlit") return "off";
  return isFaded(counts, note) ? "dim" : "lit";
}

/**
 * Whether the faint preview of the next note shows. It shows only beside a fully
 * lit target and only for a next note that is not faded, so the preview never
 * gives away a note the child is meant to find without the light.
 */
export const showNext = (pass: SongPass, counts: FadeCounts, current: Light, next: string): boolean =>
  pass === "fade" && current === "lit" && !isFaded(counts, next);

/** Whether a miss brings the target's light back. In the unlit replay only a pause does. */
export const missBringsLight = (pass: SongPass): boolean => pass === "fade";
