// Shared piano-key geometry for the per-hand Keyboard and the FullKeyboard.
// White keys lay out in document order; black keys are positioned absolutely at
// the boundary after the white key they follow (offset in white-key widths).

import { octaveOf, pitchClassOf } from "../music/notes.ts";

export type KeyboardSize = "xs" | "sm" | "md" | "lg" | "xl";

export const WHITE_WIDTH: Record<KeyboardSize, number> = { xs: 12, sm: 26, md: 34, lg: 44, xl: 60 };

const WHITE_NOTES = ["C", "D", "E", "F", "G", "A", "B"];
const BLACK_AFTER: Record<string, string> = { C: "C#", D: "D#", F: "F#", G: "G#", A: "A#" };

/** White keys spanning startNote..endNote inclusive, in scientific pitch. */
export function whiteKeysInRange(startNote: string, endNote: string): string[] {
  const startLetter = pitchClassOf(startNote);
  const startOctave = octaveOf(startNote);
  const endLetter = pitchClassOf(endNote);
  const endOctave = octaveOf(endNote);
  const whites: string[] = [];
  let started = false;
  for (let o = startOctave; o <= endOctave; o++) {
    for (const w of WHITE_NOTES) {
      if (!started) {
        if (w === startLetter && o === startOctave) started = true;
        else continue;
      }
      whites.push(`${w}${o}`);
      if (w === endLetter && o === endOctave) return whites;
    }
  }
  return whites;
}

/** The black keys that sit after the given white keys, with their offset index. */
export function blackKeysFor(whites: string[]): { name: string; offsetIndex: number }[] {
  return whites.flatMap((name, i) => {
    // A black key sits in the gap to a white's right; the final white has no
    // right neighbour, so its black-after (e.g. C#8 past C8) must not render.
    if (i === whites.length - 1) return [];
    const black = BLACK_AFTER[pitchClassOf(name)];
    return black ? [{ name: `${black}${octaveOf(name)}`, offsetIndex: i + 1 }] : [];
  });
}
