// Single source of truth for the two hand windows and the standard keyboard
// spans. These used to be restated in voicing.ts, PlayView, ChordStrip,
// DemoStage, and FullKeyboard - a resize in one place silently misaligned the
// others (V1 review risk 3). Every consumer imports from here now.
//
// The windows are contiguous: the left hand's top (E3) is the semitone below
// the right hand's floor (F3), so the two per-hand keyboards tile the piano
// without overlap. hand-ranges.test.ts pins that invariant.

import { Note } from "tonal";

export interface HandRange {
  /** Inclusive range, scientific pitch. */
  start: string;
  end: string;
  /** The same bounds as MIDI numbers, for the voicing/scoring maths. */
  loMidi: number;
  hiMidi: number;
}

export const LEFT_HAND: HandRange = { start: "C2", end: "E3", loMidi: 36, hiMidi: 52 };
export const RIGHT_HAND: HandRange = { start: "F3", end: "B4", loMidi: 53, hiMidi: 71 };

export type KeyCount = "25" | "32" | "37" | "49" | "61" | "76" | "88";

export const KEY_COUNTS: readonly KeyCount[] = ["25", "32", "37", "49", "61", "76", "88"];

/**
 * Standard controller spans. 49 keys and up cover both hand ranges. The small
 * spans (25/32/37) cannot hold both hands at once, so MIDI on a small keyboard
 * matches notes by name, in any octave (isSmallKeyboard).
 */
export const KEY_RANGES: Record<KeyCount, { start: string; end: string }> = {
  "25": { start: "C3", end: "C5" },
  "32": { start: "F2", end: "C5" },
  "37": { start: "C2", end: "C5" },
  "49": { start: "C2", end: "C6" },
  "61": { start: "C2", end: "C7" },
  "76": { start: "E1", end: "G7" },
  "88": { start: "A0", end: "C8" },
};

export function isKeyCount(v: unknown): v is KeyCount {
  return typeof v === "string" && (KEY_COUNTS as readonly string[]).includes(v);
}

/** Fewer keys than the two hand windows need (under 49). */
export function isSmallKeyboard(k: KeyCount): boolean {
  return Number(k) < 49;
}

const BLACK = new Set([1, 3, 6, 8, 10]);

/**
 * The hand window widened to show every note given. A note-sequence song plays
 * its melody as written, which can reach past the chord windows above; both
 * ends land on white keys so the keyboard starts and stops cleanly.
 */
export function rangeCovering(base: HandRange, notes: readonly string[]): HandRange {
  let lo = base.loMidi;
  let hi = base.hiMidi;
  for (const n of notes) {
    const m = Note.midi(n);
    if (m == null) continue;
    lo = Math.min(lo, m);
    hi = Math.max(hi, m);
  }
  if (lo === base.loMidi && hi === base.hiMidi) return base;
  while (BLACK.has(lo % 12)) lo--;
  while (BLACK.has(hi % 12)) hi++;
  return { start: Note.fromMidi(lo), end: Note.fromMidi(hi), loMidi: lo, hiMidi: hi };
}
