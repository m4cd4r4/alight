// The keys a lesson shows: two octaves, or one on a phone, and further down when
// its chords go below Middle C. One range for the whole lesson, so the keyboard
// does not shift from part to part.

import type { HeroRange } from "../../hero/keys.ts";
import { MIDDLE_C, rangeOf } from "../../theory/kit/keys-model.ts";
import type { Lesson } from "./types.ts";

export interface LessonKeys {
  wide: HeroRange;
  narrow: HeroRange;
}

const ONE_HAND: LessonKeys = { wide: rangeOf("C3", "C5"), narrow: rangeOf("C4", "C5") };
/** The G chord starts on B, one key under Middle C. */
const FROM_B: LessonKeys = { wide: ONE_HAND.wide, narrow: rangeOf("B3", "C5") };
/** The low notes Songs plays for C, F and G, up to the top of the F chord. */
const BOTH_HANDS: LessonKeys = { wide: rangeOf("F2", "C5"), narrow: rangeOf("F2", "A4") };

export function keysShown(lesson: Lesson): LessonKeys {
  const targets = lesson.parts.flatMap((p) => p.targets);
  if (targets.some((t) => t.bass)) return BOTH_HANDS;
  return targets.some((t) => t.chord && t.notes[0] < MIDDLE_C) ? FROM_B : ONE_HAND;
}
