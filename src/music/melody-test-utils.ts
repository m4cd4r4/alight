// Test fixtures for tunes played through their whole form (melody-form.ts,
// melodies.ts). Made-up notes: they exist to prove the machinery, never to ship.

import { AMAZING_GRACE_CHART } from "../data/amazing-grace.ts";
import type { MelodySpec } from "../data/melodies.ts";
import type { SongForm } from "../data/song-forms.ts";

/** A 4/4 tune of four bars and two lines, 14 notes, harmony in the bars. */
export const TWINKLE_LIKE: MelodySpec = {
  bars: [
    "@C C4:1:1 C4:1:1 G4:1:4 G4:1:4",
    "@F A4:1:5 A4:1:5 @C G4:2:4",
    "@F F4:1:3 F4:1:3 @C E4:1:2 E4:1:2",
    "@G D4:1:2 D4:1:2 @C C4:2:1",
  ],
  bpm: 100,
  lineNotes: [7, 7],
};

/** Words for TWINKLE_LIKE, one stanza per pass; every line has as many syllables as its line has notes. */
export const TWINKLE_LIKE_STANZAS = [
  ["Twinkle twinkle little star", "How I wonder what you are"],
  ["When the blazing sun is gone", "When he nothing shines upon"],
  ["Soon the morning comes again", "Sleepy eyes are bright at last"],
];

export const FORM_4_4 = (passes: number): SongForm => ({ metre: "4/4", beatsPerBar: 4, passes });

/**
 * Notes for the real Amazing Grace chart (amazing-grace.ts), made up: a one-beat
 * pick-up, thirteen bars of three quarter notes and a last bar of `lastBeats`.
 */
export function graceLikeBars(lastBeats = 3): string[] {
  const bar = "G4:1:1 B4:1:3 D5:1:5";
  return ["D4:1:1", ...Array.from({ length: 13 }, () => bar), `G4:${lastBeats}:1`];
}

export const GRACE_LIKE = (lastBeats = 3): MelodySpec => ({ bars: graceLikeBars(lastBeats), bpm: 80, chart: AMAZING_GRACE_CHART });

export const FORM_GRACE: SongForm = { metre: "3/4", beatsPerBar: 3, passes: 6 };
