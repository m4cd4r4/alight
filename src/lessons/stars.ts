// How a unit's stars are earned. A star stands for something played: a lit note
// or phrase played without a wrong note, a free-play step, the reward song
// played through, and the song played again without the light. A timed step
// (a beat, an echo, a held note) also needs its timing kept, by its retry at
// the latest; the runner passes that in as `clean`. A text step ("Got it!")
// has no star.

import type { Step, Unit } from "../data/lessons.ts";

/** Whether a step has a star slot at all. */
export const hasStar = (step: Step): boolean => step.kind !== "say";

/** Star slots a reward song adds: one for playing it through, one for the unlit replay. */
export const SONG_STARS = 2;

/** Star slots in a unit: one per playing step, plus two for its song. */
export const maxStars = (unit: Unit): number => unit.steps.filter(hasStar).length + (unit.reward ? SONG_STARS : 0);

/**
 * Whether finishing a step earns its star. `clean` is true when no wrong note
 * was played on it. Free play has no wrong notes, so it always earns its star.
 */
export function earnsStar(step: Step, clean: boolean): boolean {
  if (step.kind === "say") return false;
  if (step.kind === "explore") return true;
  return clean;
}

/**
 * Whether the unlit replay earns its star: only when the light never came back.
 * Wrong notes are fine as long as the child found each note without it.
 */
export const earnsUnlitStar = (lightCameBack: boolean): boolean => !lightCameBack;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

interface Summary {
  notes: number;
  song: string | null;
  stars: number;
  total: number;
  /** For a unit with a song: true when the unlit replay was played without the light coming back. */
  noLight?: boolean;
}

/** The done card's line: what the child played and the stars, with no mention of misses or help. */
export function doneSummary({ notes, song, stars, total, noLight = false }: Summary): string {
  const again = noLight ? ", then again without the light" : " twice";
  const tune = song ? ` and all of ${song.replace(/\s*\([^)]*\)$/, "")}${again}` : "";
  const played = `You played ${plural(notes, "note")}${tune}.`;
  if (stars <= 0) return played;
  return `${played} ${stars >= total ? "Every star!" : `${plural(stars, "star")}!`}`;
}
