// Spells a voiced chord's notes the way a score would: by their place in the
// chord, so Bb major reads Bb D F and C# minor reads C# E G#, not the all-sharp
// names the voicing engine uses internally. Pure, so it unit-tests.

import { octaveOf, pitchClassOf } from "./notes.ts";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
const PC_OF: Record<string, number> = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6,
  G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11,
};

// Chord roots spelled on a white-key neighbour ("E#dim" in a C# minor score).
// Chord names only: voiced notes are always sharp-spelled, never E# or B#.
const EDGE_ROOT_PC: Record<string, number> = { "E#": 5, "B#": 0, Fb: 4, Cb: 11 };

/** Letter steps above the root for each semitone interval (major-key default). */
const DEGREE_STEPS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

export interface SpelledNote {
  /** Scientific name with the staff letter, e.g. "Db4" (B#3 for a high-C sharp). */
  note: string;
  /** -1 flat, 0 natural, 1 sharp, 2 double sharp, -2 double flat. */
  accidental: number;
}

function midiOf(note: string): number {
  return (octaveOf(note) + 1) * 12 + (PC_OF[pitchClassOf(note)] ?? 0);
}

/** Root letter and pitch class of a chord symbol; null when it has none. */
function rootOf(chordName: string): { letter: number; pc: number; quality: string } | null {
  const m = chordName.match(/^([A-G])([#b]?)(.*?)(?:\/[A-G][#b]?)?$/);
  if (!m) return null;
  const pc = PC_OF[m[1] + m[2]] ?? EDGE_ROOT_PC[m[1] + m[2]];
  if (pc === undefined) return null;
  return { letter: LETTERS.indexOf(m[1]), pc, quality: m[3] };
}

/** Spell `notes` (sharp-named, as voiced) against `chordName`. */
export function spellChord(chordName: string, notes: string[]): SpelledNote[] {
  const root = rootOf(chordName);
  const aug = !!root && /aug|\+/.test(root.quality);
  const dim = !!root && /dim|°/.test(root.quality);
  return notes.map((note) => {
    const midi = midiOf(note);
    if (!root) return { note, accidental: pitchClassOf(note).includes("#") ? 1 : 0 };
    const interval = (((midi % 12) - root.pc) % 12 + 12) % 12;
    let steps = DEGREE_STEPS[interval];
    if (interval === 8 && aug) steps = 4;
    if (interval === 9 && dim) steps = 6;
    const letterIdx = (root.letter + steps) % 7;
    // Choose the octave that puts the letter's natural note within two semitones.
    const natural = NATURAL_PC[letterIdx];
    let oct = Math.floor(midi / 12) - 1;
    let accidental = midi - ((oct + 1) * 12 + natural);
    for (const o of [oct - 1, oct + 1]) {
      const a = midi - ((o + 1) * 12 + natural);
      if (Math.abs(a) < Math.abs(accidental)) {
        oct = o;
        accidental = a;
      }
    }
    return { note: `${LETTERS[letterIdx]}${oct}`, accidental };
  });
}

/** Display glyph for an accidental ("" for natural). */
export function accidentalGlyph(accidental: number): string {
  return { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" }[accidental] ?? "";
}
