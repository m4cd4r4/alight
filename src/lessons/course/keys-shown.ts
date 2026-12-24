// The keys a lesson shows: two octaves, or one on a phone, and further down when
// its chords go below Middle C. One range for the whole lesson, so the keyboard
// does not shift from part to part.

import { isBlack, type HeroRange } from "../../hero/keys.ts";
import { MIDDLE_C, midiOf, rangeOf } from "../../theory/kit/keys-model.ts";
import type { Lesson } from "./types.ts";
import { isLeftOnly, usesBothHands } from "./walk.ts";

export interface LessonKeys {
  wide: HeroRange;
  narrow: HeroRange;
}

const ONE_HAND: LessonKeys = { wide: rangeOf("C3", "C5"), narrow: rangeOf("C4", "C5") };
/** The G chord starts on B, one key under Middle C. */
const FROM_B: LessonKeys = { wide: ONE_HAND.wide, narrow: rangeOf("B3", "C5") };
/** The low notes Songs plays for C, F and G, up to the top of the F chord. */
const BOTH_HANDS: LessonKeys = { wide: rangeOf("F2", "C5"), narrow: rangeOf("F2", "A4") };

/** The left hand's five keys, with Middle C to the right of them. */
const LEFT_HAND: LessonKeys = { wide: ONE_HAND.wide, narrow: rangeOf("C3", "C4") };
/** The left hand's G chord starts on the B under its C. */
const LEFT_CHORDS: LessonKeys = { wide: rangeOf("B2", "C5"), narrow: rangeOf("B2", "C4") };

/** The left hand's chords and the tune over them. On a phone, only the keys the lesson needs, and G at least. */
const together = (notes: readonly number[]): LessonKeys => ({
  wide: LEFT_CHORDS.wide,
  narrow: { low: Math.min(...notes), high: Math.max(midiOf("G4"), ...notes) },
});

/** A right-hand tune that goes above the C over Middle C: two octaves from Middle C, or on a phone its own keys, white to white. */
const upHigh = (notes: readonly number[]): LessonKeys => {
  const [low, high] = [Math.min(...notes), Math.max(...notes)];
  return { wide: rangeOf("C4", "C6"), narrow: { low: isBlack(low) ? low - 1 : low, high: isBlack(high) ? high + 1 : high } };
};

export function keysShown(lesson: Lesson): LessonKeys {
  const targets = lesson.parts.flatMap((p) => p.targets);
  if (targets.every((t) => !t.left && !t.bass) && targets.some((t) => Math.max(...t.notes) > ONE_HAND.wide.high)) return upHigh(targets.flatMap((t) => t.notes));
  if (targets.some((t) => t.bass)) return BOTH_HANDS;
  if (usesBothHands(targets)) return together(targets.flatMap((t) => t.notes));
  if (isLeftOnly(targets)) return targets.some((t) => t.chord) ? LEFT_CHORDS : LEFT_HAND;
  return targets.some((t) => t.chord && t.notes[0] < MIDDLE_C) ? FROM_B : ONE_HAND;
}
