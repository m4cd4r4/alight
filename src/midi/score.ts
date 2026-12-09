// Pure chord scorer: compare the notes the player is physically holding against
// the current target voicing. React-free, unit-tested under node --test. The
// three buckets map straight onto keyboard states: correct -> is-correct,
// missing -> the still-lit is-now keys, extra -> is-wrong.

import { pitchClassOf } from "../music/notes.ts";

export interface ChordScore {
  /** Target notes currently held. */
  correct: string[];
  /** Target notes not yet held. */
  missing: string[];
  /** Held notes that are not in the target. */
  extra: string[];
  /** Every target note held, and (strict) no extras held. */
  complete: boolean;
}

export interface ScoreOptions {
  /** Match by pitch class (any octave) instead of octave-exact. Default false. */
  pitchClass?: boolean;
  /** "complete" ignores extra notes, for beginners who fat-finger. Default false. */
  lenient?: boolean;
}

const keyOf = (note: string, pitchClass: boolean) => (pitchClass ? pitchClassOf(note) : note);

/**
 * Score a held set against a target set. Both are sharp-spelled scientific
 * pitch (the strings Note.fromMidiSharps produces), so octave-exact comparison
 * is a plain set difference; pitchClass folds both sides to their letter+
 * accidental first.
 */
export function scoreChord(
  target: ReadonlySet<string>,
  held: ReadonlySet<string>,
  opts: ScoreOptions = {},
): ChordScore {
  const pc = !!opts.pitchClass;
  const heldKeys = new Set([...held].map((n) => keyOf(n, pc)));
  const targetKeys = new Set([...target].map((n) => keyOf(n, pc)));

  const correct: string[] = [];
  const missing: string[] = [];
  for (const note of target) {
    (heldKeys.has(keyOf(note, pc)) ? correct : missing).push(note);
  }
  const extra = [...held].filter((note) => !targetKeys.has(keyOf(note, pc)));

  const complete = missing.length === 0 && (!!opts.lenient || extra.length === 0);
  return { correct, missing, extra, complete };
}
